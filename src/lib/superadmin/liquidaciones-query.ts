import "server-only";

import { prisma } from "@/lib/prisma";
import {
  dateKeyAr,
  parseDateKeyAsArEndExclusive,
  parseDateKeyAsArStart,
} from "@/lib/timezone-ar";
import { getLiquidacionesPlatformKpis } from "@/lib/superadmin/platform-liquidacion";

function monthRangeAr(now = new Date()): { gte: Date; lt: Date } {
  const key = dateKeyAr(now);
  const [y, m] = key.split("-").map(Number);
  const startKey = `${y}-${String(m).padStart(2, "0")}-01`;
  const nextM = m === 12 ? 1 : m! + 1;
  const nextY = m === 12 ? y! + 1 : y!;
  const endKey = `${nextY}-${String(nextM).padStart(2, "0")}-01`;
  return {
    gte: parseDateKeyAsArStart(startKey),
    lt: parseDateKeyAsArStart(endKey),
  };
}

export type LiquidacionPlatformListRow = {
  id: string;
  logisticaId: string;
  logisticaNombre: string;
  logisticaSlug: string;
  periodoDesde: string;
  periodoHasta: string;
  cantidadEnvios: number;
  precioUnitario: number;
  importeTotal: number;
  estado: string;
  createdAt: string;
};

export async function getLiquidacionesPlatformPanelData() {
  const month = monthRangeAr();
  const [kpis, rows] = await Promise.all([
    getLiquidacionesPlatformKpis(month),
    prisma.liquidacionPlatform.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        logistica: { select: { id: true, nombre: true, slug: true } },
      },
    }),
  ]);

  const list: LiquidacionPlatformListRow[] = rows.map((r) => ({
    id: r.id,
    logisticaId: r.logisticaId,
    logisticaNombre: r.logistica.nombre,
    logisticaSlug: r.logistica.slug,
    periodoDesde: r.periodoDesde.toISOString(),
    periodoHasta: r.periodoHasta.toISOString(),
    cantidadEnvios: r.cantidadEnvios,
    precioUnitario: Number(r.precioUnitario),
    importeTotal: Number(r.importeTotal),
    estado: r.estado,
    createdAt: r.createdAt.toISOString(),
  }));

  return { kpis, rows: list };
}

export async function getLiquidacionPlatformDetail(id: string) {
  return prisma.liquidacionPlatform.findUnique({
    where: { id },
    include: {
      logistica: { select: { id: true, nombre: true, slug: true } },
      items: {
        orderBy: { entregadoAt: "asc" },
        include: {
          envio: {
            select: {
              id: true,
              codigo: true,
              destinatario: true,
            },
          },
        },
      },
    },
  });
}

export function parseOptionalDateKeyRange(
  desde?: string | null,
  hasta?: string | null,
): { gte?: Date; lt?: Date } {
  const out: { gte?: Date; lt?: Date } = {};
  if (desde && /^\d{4}-\d{2}-\d{2}$/.test(desde)) {
    out.gte = parseDateKeyAsArStart(desde);
  }
  if (hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    out.lt = parseDateKeyAsArEndExclusive(hasta);
  }
  return out;
}
