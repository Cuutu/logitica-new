import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS, ENVIO_ORIGEN_LABELS } from "@/lib/constants";

function escapeCsv(value: string) {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.clienteId || session.user.rol !== "CLIENTE") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const estado = searchParams.get("estado");

  const envios = await prisma.envio.findMany({
    where: {
      clienteId: session.user.clienteId,
      ...(estado ? { estado: estado as never } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  const header = [
    "codigo",
    "destinatario",
    "telefono",
    "email",
    "direccion",
    "estado",
    "origen",
    "ventana_desde",
    "ventana_hasta",
    "created_at",
  ].join(",");

  const rows = envios.map((e) =>
    [
      e.codigo,
      e.destinatario,
      e.telefono ?? "",
      e.email ?? "",
      e.direccion,
      ESTADO_ENVIO_LABELS[e.estado],
      ENVIO_ORIGEN_LABELS[e.origen],
      e.ventanaDesde?.toISOString() ?? "",
      e.ventanaHasta?.toISOString() ?? "",
      e.createdAt.toISOString(),
    ]
      .map(escapeCsv)
      .join(","),
  );

  const csv = [header, ...rows].join("\n");
  const filename = `mis-envios-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
