import "server-only";

import { prisma } from "@/lib/prisma";
import { dateKeyAr, parseDateKeyAsArStart } from "@/lib/timezone-ar";
import {
  importePendienteArs,
  TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS,
} from "@/lib/superadmin/platform-billing";
import { countPlatformMetricsByLogistica } from "@/lib/superadmin/platform-liquidacion";

export type LogisticaListRow = {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  createdAt: Date;
  adminEmail: string | null;
  adminNombre: string | null;
  clientes: number;
  choferes: number;
  precioPorEntrega: number;
  entregadosEsteMes: number;
  sinLiquidar: number;
  importePendiente: number;
  ultimaActividad: Date;
};

export type LogisticasKpis = {
  activas: number;
  entregadosEsteMes: number;
  sinLiquidar: number;
  facturacionPendiente: number;
};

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

export async function getLogisticasPanelData(): Promise<{
  kpis: LogisticasKpis;
  rows: LogisticaListRow[];
}> {
  const month = monthRangeAr();

  const [logisticas, activas, metrics, lastActivity] = await Promise.all([
    prisma.logistica.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { choferes: true, clientes: true } },
        users: {
          where: { rol: "ADMIN" },
          select: { email: true, nombre: true },
          take: 1,
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.logistica.count({ where: { activa: true } }),
    countPlatformMetricsByLogistica({
      monthGte: month.gte,
      monthLt: month.lt,
    }),
    prisma.$queryRaw<{ logisticaId: string; ultima: Date }[]>`
      SELECT c."logisticaId" AS "logisticaId", MAX(e."updatedAt") AS "ultima"
      FROM "Envio" e
      INNER JOIN "Cliente" c ON c.id = e."clienteId"
      GROUP BY c."logisticaId"
    `,
  ]);

  const lastMap = new Map(lastActivity.map((r) => [r.logisticaId, r.ultima]));

  let facturacionPendiente = 0;
  const rows: LogisticaListRow[] = logisticas.map((l) => {
    const sinLiquidar = metrics.sinLiquidarByLogistica.get(l.id) ?? 0;
    const precio = Number(l.precioPorEntrega);
    const importePendiente = importePendienteArs(sinLiquidar, precio);
    facturacionPendiente += importePendiente;
    return {
      id: l.id,
      nombre: l.nombre,
      slug: l.slug,
      activa: l.activa,
      createdAt: l.createdAt,
      adminEmail: l.users[0]?.email ?? null,
      adminNombre: l.users[0]?.nombre ?? null,
      clientes: l._count.clientes,
      choferes: l._count.choferes,
      precioPorEntrega: precio,
      entregadosEsteMes: metrics.entregadosMesByLogistica.get(l.id) ?? 0,
      sinLiquidar,
      importePendiente,
      ultimaActividad: lastMap.get(l.id) ?? l.createdAt,
    };
  });

  return {
    kpis: {
      activas,
      entregadosEsteMes: metrics.entregadosMesTotal,
      sinLiquidar: metrics.sinLiquidarTotal,
      facturacionPendiente,
    },
    rows,
  };
}

export { TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS };
