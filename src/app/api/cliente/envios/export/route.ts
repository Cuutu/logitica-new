import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS, ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { buildCsv, csvResponse, formatCsvDate } from "@/lib/csv";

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

  const csv = buildCsv(
    [
      "codigo",
      "destinatario",
      "telefono",
      "email",
      "direccion",
      "estado",
      "origen",
      "notas",
      "ventana_desde",
      "ventana_hasta",
      "creado",
    ],
    envios.map((e) => [
      e.codigo,
      e.destinatario,
      e.telefono ?? "",
      e.email ?? "",
      e.direccion,
      ESTADO_ENVIO_LABELS[e.estado],
      ENVIO_ORIGEN_LABELS[e.origen],
      e.notasEntrega ?? "",
      formatCsvDate(e.ventanaDesde),
      formatCsvDate(e.ventanaHasta),
      formatCsvDate(e.createdAt),
    ]),
  );

  const filename = `mis-envios-${new Date().toISOString().slice(0, 10)}.csv`;
  const { body, headers } = csvResponse(csv, filename);
  return new NextResponse(body, { headers });
}
