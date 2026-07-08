import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";

function escapeCsv(value: string) {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.rol !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const envios = await prisma.envio.findMany({
    include: { cliente: { select: { nombre: true } } },
    orderBy: { createdAt: "desc" },
  });

  const header = [
    "codigo",
    "destinatario",
    "telefono",
    "direccion",
    "cliente",
    "estado",
    "ventana_desde",
    "ventana_hasta",
    "created_at",
  ].join(",");

  const rows = envios.map((e) =>
    [
      e.codigo,
      e.destinatario,
      e.telefono ?? "",
      e.direccion,
      e.cliente.nombre,
      ESTADO_ENVIO_LABELS[e.estado],
      e.ventanaDesde?.toISOString() ?? "",
      e.ventanaHasta?.toISOString() ?? "",
      e.createdAt.toISOString(),
    ]
      .map(escapeCsv)
      .join(","),
  );

  const csv = [header, ...rows].join("\n");
  const filename = `envios-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
