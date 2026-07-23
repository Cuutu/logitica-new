import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS, ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { envioWhereLogistica } from "@/lib/tenant";
import { buildCsv, csvResponse, formatCsvDate } from "@/lib/csv";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.rol !== "ADMIN" || !session.user.logisticaId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const logisticaId = session.user.logisticaId;
  const envios = await prisma.envio.findMany({
    where: envioWhereLogistica(logisticaId),
    include: { cliente: { select: { nombre: true } } },
    orderBy: { createdAt: "desc" },
  });

  const csv = buildCsv(
    [
      "codigo",
      "destinatario",
      "telefono",
      "email",
      "direccion",
      "cliente",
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
      e.cliente.nombre,
      ESTADO_ENVIO_LABELS[e.estado],
      ENVIO_ORIGEN_LABELS[e.origen],
      e.notasEntrega ?? "",
      formatCsvDate(e.ventanaDesde),
      formatCsvDate(e.ventanaHasta),
      formatCsvDate(e.createdAt),
    ]),
  );

  const filename = `envios-${new Date().toISOString().slice(0, 10)}.csv`;
  const { body, headers } = csvResponse(csv, filename);
  return new NextResponse(body, { headers });
}
