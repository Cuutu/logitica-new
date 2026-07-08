import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getInformesData,
  parseInformesPeriod,
} from "@/lib/informes/query";
import {
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";

function escapeCsv(value: string) {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function periodRange(days: number) {
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  from.setHours(0, 0, 0, 0);
  return { from, to };
}

async function fetchEnviosRows(from: Date, to: Date, logisticaId: string) {
  const envios = await prisma.envio.findMany({
    where: {
      createdAt: { gte: from, lte: to },
      ...envioWhereLogistica(logisticaId),
    },
    include: {
      cliente: { select: { nombre: true } },
      ruta: {
        select: {
          chofer: { select: { user: { select: { nombre: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return envios.map((e) => ({
    codigo: e.codigo,
    cliente: e.cliente.nombre,
    destinatario: e.destinatario,
    direccion: e.direccion,
    estado: e.estado,
    chofer: e.ruta?.chofer.user.nombre ?? "",
    creado: e.createdAt.toISOString().slice(0, 10),
    actualizado: e.updatedAt.toISOString().slice(0, 10),
  }));
}

async function fetchRutasRows(from: Date, to: Date, logisticaId: string) {
  const rutas = await prisma.ruta.findMany({
    where: {
      fecha: { gte: from, lte: to },
      ...rutaWhereLogistica(logisticaId),
    },
    include: {
      chofer: { include: { user: { select: { nombre: true } } } },
      envios: { select: { estado: true } },
    },
    orderBy: { fecha: "desc" },
  });

  return rutas.map((r) => {
    const entregados = r.envios.filter((e) => e.estado === "ENTREGADO").length;
    const fallidos = r.envios.filter((e) => e.estado === "FALLIDO").length;
    const total = r.envios.length;
    return {
      chofer: r.chofer.user.nombre,
      fecha: r.fecha.toISOString().slice(0, 10),
      estado: r.estado,
      paradas: total,
      entregados,
      fallidos,
      tasa: total ? Math.round((entregados / total) * 100) : 0,
    };
  });
}

function buildSummaryCsv(data: Awaited<ReturnType<typeof getInformesData>>) {
  const lines: string[] = [
    `Informe Reparto,${data.from},${data.to}`,
    "",
    "KPI,valor",
    `Envíos creados,${data.kpis.creados}`,
    `Entregados,${data.kpis.entregados}`,
    `Fallidos,${data.kpis.fallidos}`,
    `Tasa éxito,${data.kpis.tasaExito}%`,
    `Rutas,${data.kpis.rutas}`,
    `Rutas finalizadas,${data.kpis.rutasFinalizadas}`,
    "",
    "Día,Entregados,Fallidos,Creados",
    ...data.daily.map(
      (d) => `${d.date},${d.entregados},${d.fallidos},${d.creados}`,
    ),
    "",
    "Chofer,Entregados,Fallidos,Tasa",
    ...data.choferes.map(
      (r) =>
        `${escapeCsv(r.nombre)},${r.entregados},${r.fallidos},${r.tasa}%`,
    ),
    "",
    "Cliente,Entregados,Fallidos,Tasa",
    ...data.clientes.map(
      (r) =>
        `${escapeCsv(r.nombre)},${r.entregados},${r.fallidos},${r.tasa}%`,
    ),
    "",
    "Motivo fallo,Cantidad",
    ...data.motivosFallido.map(
      (m) => `${escapeCsv(m.motivo)},${m.count}`,
    ),
  ];
  return lines.join("\n");
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.rol !== "ADMIN" || !session.user.logisticaId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const logisticaId = session.user.logisticaId;
  const { searchParams } = new URL(request.url);
  const period = parseInformesPeriod(searchParams.get("dias") ?? undefined);
  const tipo = searchParams.get("tipo") ?? "resumen";
  const format = searchParams.get("format") ?? "csv";
  const data = await getInformesData(period, logisticaId);
  const { from, to } = periodRange(period);

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();

    const resumen = [
      ["Informe Reparto", data.from, data.to],
      [],
      ["KPI", "Valor"],
      ["Envíos creados", data.kpis.creados],
      ["Entregados", data.kpis.entregados],
      ["Fallidos", data.kpis.fallidos],
      ["Tasa éxito", `${data.kpis.tasaExito}%`],
      ["Rutas", data.kpis.rutas],
      ["Rutas finalizadas", data.kpis.rutasFinalizadas],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumen), "Resumen");

    const dailySheet = [
      ["Día", "Entregados", "Fallidos", "Creados"],
      ...data.daily.map((d) => [d.date, d.entregados, d.fallidos, d.creados]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dailySheet), "Diario");

    if (tipo === "full" || tipo === "envios") {
      const envios = await fetchEnviosRows(from, to, logisticaId);
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(envios),
        "Envíos",
      );
    }

    if (tipo === "full" || tipo === "rutas") {
      const rutas = await fetchRutasRows(from, to, logisticaId);
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(rutas),
        "Rutas",
      );
    }

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const filename = `informe-${data.from}_${data.to}.xlsx`;

    return new NextResponse(buf, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  if (tipo === "envios") {
    const envios = await fetchEnviosRows(from, to, logisticaId);
    const header = "codigo,cliente,destinatario,direccion,estado,chofer,creado,actualizado";
    const rows = envios.map(
      (e) =>
        `${escapeCsv(e.codigo)},${escapeCsv(e.cliente)},${escapeCsv(e.destinatario)},${escapeCsv(e.direccion)},${e.estado},${escapeCsv(e.chofer)},${e.creado},${e.actualizado}`,
    );
    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="envios-${data.from}_${data.to}.csv"`,
      },
    });
  }

  if (tipo === "rutas") {
    const rutas = await fetchRutasRows(from, to, logisticaId);
    const header = "chofer,fecha,estado,paradas,entregados,fallidos,tasa";
    const rows = rutas.map(
      (r) =>
        `${escapeCsv(r.chofer)},${r.fecha},${r.estado},${r.paradas},${r.entregados},${r.fallidos},${r.tasa}%`,
    );
    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rutas-${data.from}_${data.to}.csv"`,
      },
    });
  }

  const csv = buildSummaryCsv(data);
  const filename = `informe-${data.from}_${data.to}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
