import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS, ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { buildCsv, csvResponse, formatCsvDate } from "@/lib/csv";
import {
  buildEnviosWhere,
  hasActiveEnviosFilters,
  parseEnviosFilters,
  type RawSearchParams,
} from "@/app/admin/envios/filtros";

/** Mismos filtros que el listado de Envíos (query string), sin paginar. */
export async function GET(request: Request) {
  const session = await auth();
  if (
    !session?.user ||
    session.user.userActivo === false ||
    session.user.rol !== "ADMIN" ||
    !session.user.logisticaId
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const logisticaId = session.user.logisticaId;
  const params: RawSearchParams = Object.fromEntries(
    new URL(request.url).searchParams,
  );
  const filters = parseEnviosFilters(params);
  const envios = await prisma.envio.findMany({
    where: buildEnviosWhere(filters, logisticaId),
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

  const filename = `envios-${new Date().toISOString().slice(0, 10)}${
    hasActiveEnviosFilters(filters) ? "-filtrado" : ""
  }.csv`;
  const { body, headers } = csvResponse(csv, filename);
  return new NextResponse(body, { headers });
}
