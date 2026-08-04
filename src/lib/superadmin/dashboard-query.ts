import "server-only";

import { prisma } from "@/lib/prisma";
import { todayRangeAr } from "@/lib/timezone-ar";
import { importePendienteArs } from "@/lib/superadmin/platform-billing";
import { countPlatformMetricsByLogistica } from "@/lib/superadmin/platform-liquidacion";

export type DashboardKpis = {
  activas: number;
  entregadosHoy: number;
  sinLiquidar: number;
  importePendiente: number;
};

export type DashboardLogisticaRow = {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  enviosHoy: number;
  entregadosHoy: number;
  sinLiquidar: number;
  precioPorEntrega: number;
  importePendiente: number;
  ultimaActividadIso: string;
};

export async function getSuperadminDashboardData(): Promise<{
  kpis: DashboardKpis;
  rows: DashboardLogisticaRow[];
}> {
  const today = todayRangeAr();
  const now = new Date();
  const keyParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const y = keyParts.find((p) => p.type === "year")?.value;
  const m = keyParts.find((p) => p.type === "month")?.value;
  const monthGte = new Date(`${y}-${m}-01T00:00:00-03:00`);
  const nextM = Number(m) === 12 ? 1 : Number(m) + 1;
  const nextY = Number(m) === 12 ? Number(y) + 1 : Number(y);
  const monthLt = new Date(
    `${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00-03:00`,
  );

  const [
    activas,
    logisticas,
    metrics,
    entregadosHoyRows,
    enviosHoyRows,
    lastActivity,
  ] = await Promise.all([
    prisma.logistica.count({ where: { activa: true } }),
    prisma.logistica.findMany({
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        slug: true,
        activa: true,
        createdAt: true,
        precioPorEntrega: true,
      },
    }),
    countPlatformMetricsByLogistica({ monthGte, monthLt }),
    prisma.$queryRaw<{ logisticaId: string; n: number }[]>`
      WITH first_entregado AS (
        SELECT DISTINCT ON (ee."envioId")
          ee."envioId",
          ee."createdAt" AS "entregadoAt",
          c."logisticaId" AS "logisticaId"
        FROM "EventoEnvio" ee
        INNER JOIN "Envio" e ON e.id = ee."envioId"
        INNER JOIN "Cliente" c ON c.id = e."clienteId"
        WHERE ee.estado = CAST('ENTREGADO' AS "EstadoEnvio")
        ORDER BY ee."envioId", ee."createdAt" ASC, ee.id ASC
      )
      SELECT f."logisticaId" AS "logisticaId", COUNT(*)::int AS n
      FROM first_entregado f
      WHERE f."entregadoAt" >= ${today.gte}
        AND f."entregadoAt" < ${today.lt}
      GROUP BY f."logisticaId"
    `,
    prisma.$queryRaw<{ logisticaId: string; n: number }[]>`
      SELECT c."logisticaId" AS "logisticaId", COUNT(*)::int AS n
      FROM "Envio" e
      INNER JOIN "Cliente" c ON c.id = e."clienteId"
      WHERE e."createdAt" >= ${today.gte}
        AND e."createdAt" < ${today.lt}
      GROUP BY c."logisticaId"
    `,
    prisma.$queryRaw<{ logisticaId: string; ultima: Date }[]>`
      SELECT c."logisticaId" AS "logisticaId", MAX(e."updatedAt") AS "ultima"
      FROM "Envio" e
      INNER JOIN "Cliente" c ON c.id = e."clienteId"
      GROUP BY c."logisticaId"
    `,
  ]);

  const entregadosHoyMap = new Map(
    entregadosHoyRows.map((r) => [r.logisticaId, r.n]),
  );
  const enviosHoyMap = new Map(enviosHoyRows.map((r) => [r.logisticaId, r.n]));
  const lastMap = new Map(lastActivity.map((r) => [r.logisticaId, r.ultima]));
  const entregadosHoyTotal = entregadosHoyRows.reduce((a, r) => a + r.n, 0);

  let importePendienteTotal = 0;
  const rows: DashboardLogisticaRow[] = logisticas.map((l) => {
    const sinLiquidar = metrics.sinLiquidarByLogistica.get(l.id) ?? 0;
    const precio = Number(l.precioPorEntrega);
    const importePendiente = importePendienteArs(sinLiquidar, precio);
    importePendienteTotal += importePendiente;
    return {
      id: l.id,
      nombre: l.nombre,
      slug: l.slug,
      activa: l.activa,
      enviosHoy: enviosHoyMap.get(l.id) ?? 0,
      entregadosHoy: entregadosHoyMap.get(l.id) ?? 0,
      sinLiquidar,
      precioPorEntrega: precio,
      importePendiente,
      ultimaActividadIso: (lastMap.get(l.id) ?? l.createdAt).toISOString(),
    };
  });

  return {
    kpis: {
      activas,
      entregadosHoy: entregadosHoyTotal,
      sinLiquidar: metrics.sinLiquidarTotal,
      importePendiente: importePendienteTotal,
    },
    rows,
  };
}
