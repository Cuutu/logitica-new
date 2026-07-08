import { prisma } from "@/lib/prisma";
import { buildTrackingUrl, buildChoferEscaneoUrl } from "@/lib/etiquetas/app-url";
import { generateBarcodeDataUrl, generateQrDataUrl } from "@/lib/etiquetas/codes";
import type { LabelEnvio } from "@/lib/etiquetas/types";
import { ESTADOS_ETIQUETA_IMPRESOS } from "@/lib/constants";
import { envioWhereLogistica } from "@/lib/tenant";
import type { Prisma, EstadoEnvio } from "@/generated/prisma/client";

const envioInclude = {
  cliente: { select: { nombre: true } },
  ruta: {
    select: {
      fecha: true,
      chofer: { include: { user: { select: { nombre: true } } } },
    },
  },
} satisfies Prisma.EnvioInclude;

type RawEnvio = Prisma.EnvioGetPayload<{ include: typeof envioInclude }>;

async function toLabelEnvio(envio: RawEnvio): Promise<LabelEnvio> {
  const trackingUrl = buildTrackingUrl(envio.codigo);
  const entregaUrl = buildChoferEscaneoUrl(envio.codigo);
  const [barcodeDataUrl, qrDataUrl] = await Promise.all([
    generateBarcodeDataUrl(envio.codigo),
    generateQrDataUrl(entregaUrl),
  ]);

  return {
    id: envio.id,
    codigo: envio.codigo,
    destinatario: envio.destinatario,
    telefono: envio.telefono,
    direccion: envio.direccion,
    notasEntrega: envio.notasEntrega,
    orden: envio.orden,
    clienteNombre: envio.cliente.nombre,
    choferNombre: envio.ruta?.chofer.user.nombre ?? null,
    rutaFecha: envio.ruta?.fecha ?? null,
    ventanaDesde: envio.ventanaDesde,
    ventanaHasta: envio.ventanaHasta,
    trackingUrl,
    entregaUrl,
    barcodeDataUrl,
    qrDataUrl,
  };
}

export async function fetchLabelsByIds(
  ids: string[],
  logisticaId: string,
): Promise<LabelEnvio[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return [];

  const envios = await prisma.envio.findMany({
    where: { id: { in: unique }, ...envioWhereLogistica(logisticaId) },
    include: envioInclude,
  });

  const byId = new Map(envios.map((e) => [e.id, e]));
  const ordered = unique
    .map((id) => byId.get(id))
    .filter((e): e is RawEnvio => !!e);

  return Promise.all(ordered.map(toLabelEnvio));
}

export async function fetchLabelsByRutaId(
  rutaId: string,
  logisticaId: string,
): Promise<LabelEnvio[]> {
  const envios = await prisma.envio.findMany({
    where: { rutaId, ...envioWhereLogistica(logisticaId) },
    include: envioInclude,
    orderBy: { orden: "asc" },
  });
  return Promise.all(envios.map(toLabelEnvio));
}

export async function fetchLabelsForEtiquetasPage(
  logisticaId: string,
  filters: {
  estado?: string;
  clienteId?: string;
  fecha?: string;
  q?: string;
  limit?: number;
}) {
  const where: Prisma.EnvioWhereInput = {
    ...envioWhereLogistica(logisticaId),
  };

  if (filters.estado === "all") {
    // sin filtro de estado
  } else if (filters.estado) {
    where.estado = filters.estado as EstadoEnvio;
  } else {
    where.estado = { notIn: ESTADOS_ETIQUETA_IMPRESOS };
  }
  if (filters.clienteId) {
    where.clienteId = filters.clienteId;
  }
  if (filters.fecha) {
    const start = new Date(`${filters.fecha}T00:00:00`);
    const end = new Date(`${filters.fecha}T23:59:59.999`);
    where.createdAt = { gte: start, lt: end };
  }
  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { destinatario: { contains: q, mode: "insensitive" } },
      { direccion: { contains: q, mode: "insensitive" } },
      { codigo: { contains: q, mode: "insensitive" } },
      { telefono: { contains: q, mode: "insensitive" } },
    ];
  }

  return prisma.envio.findMany({
    where,
    include: { cliente: { select: { nombre: true } } },
    orderBy: [{ rutaId: "asc" }, { orden: "asc" }, { createdAt: "desc" }],
    take: filters.limit ?? 500,
  });
}
