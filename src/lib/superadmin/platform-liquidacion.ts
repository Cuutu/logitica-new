import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  assertTransitionPlatform,
  computePlatformTotals,
  platformBillingKey,
  resolvePeriodoAr,
  TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS,
  type PlatformEstado,
} from "@/lib/superadmin/platform-billing";

export { resolvePeriodoAr };

export type EligiblePlatformEnvio = {
  envioId: string;
  codigo: string;
  destinatario: string;
  entregadoAt: Date;
};

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

/**
 * Primer evento ENTREGADO por envío (DISTINCT), en período, sin billingKey activa,
 * solo de la logística indicada.
 */
export async function findEligiblePlatformEnvios(input: {
  logisticaId: string;
  periodoDesde: Date;
  periodoHastaExclusive: Date;
}): Promise<EligiblePlatformEnvio[]> {
  return prisma.$queryRaw<EligiblePlatformEnvio[]>`
    SELECT
      first_e."envioId" AS "envioId",
      e.codigo AS "codigo",
      e.destinatario AS "destinatario",
      first_e."entregadoAt" AS "entregadoAt"
    FROM (
      SELECT DISTINCT ON (ee."envioId")
        ee."envioId",
        ee."createdAt" AS "entregadoAt"
      FROM "EventoEnvio" ee
      INNER JOIN "Envio" e0 ON e0.id = ee."envioId"
      INNER JOIN "Cliente" c0 ON c0.id = e0."clienteId"
      WHERE ee.estado = CAST('ENTREGADO' AS "EstadoEnvio")
        AND c0."logisticaId" = ${input.logisticaId}
      ORDER BY ee."envioId", ee."createdAt" ASC, ee.id ASC
    ) first_e
    INNER JOIN "Envio" e ON e.id = first_e."envioId"
    WHERE first_e."entregadoAt" >= ${input.periodoDesde}
      AND first_e."entregadoAt" < ${input.periodoHastaExclusive}
      AND NOT EXISTS (
        SELECT 1
        FROM "LiquidacionPlatformItem" i
        WHERE i."envioId" = first_e."envioId"
          AND i."billingKey" IS NOT NULL
      )
    ORDER BY first_e."entregadoAt" ASC
  `;
}

/** Conteos por logística: entregados (primer ENTREGADO) en rango + sin liquidar (todos). */
export async function countPlatformMetricsByLogistica(input: {
  monthGte: Date;
  monthLt: Date;
}): Promise<{
  entregadosMesByLogistica: Map<string, number>;
  sinLiquidarByLogistica: Map<string, number>;
  entregadosMesTotal: number;
  sinLiquidarTotal: number;
}> {
  type Row = { logisticaId: string; entregadosMes: number; sinLiquidar: number };

  const rows = await prisma.$queryRaw<Row[]>`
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
    ),
    billed AS (
      SELECT DISTINCT i."envioId"
      FROM "LiquidacionPlatformItem" i
      WHERE i."billingKey" IS NOT NULL
    )
    SELECT
      f."logisticaId" AS "logisticaId",
      COUNT(*) FILTER (
        WHERE f."entregadoAt" >= ${input.monthGte}
          AND f."entregadoAt" < ${input.monthLt}
      )::int AS "entregadosMes",
      COUNT(*) FILTER (
        WHERE b."envioId" IS NULL
      )::int AS "sinLiquidar"
    FROM first_entregado f
    LEFT JOIN billed b ON b."envioId" = f."envioId"
    GROUP BY f."logisticaId"
  `;

  const entregadosMesByLogistica = new Map<string, number>();
  const sinLiquidarByLogistica = new Map<string, number>();
  let entregadosMesTotal = 0;
  let sinLiquidarTotal = 0;

  for (const r of rows) {
    entregadosMesByLogistica.set(r.logisticaId, r.entregadosMes);
    sinLiquidarByLogistica.set(r.logisticaId, r.sinLiquidar);
    entregadosMesTotal += r.entregadosMes;
    sinLiquidarTotal += r.sinLiquidar;
  }

  return {
    entregadosMesByLogistica,
    sinLiquidarByLogistica,
    entregadosMesTotal,
    sinLiquidarTotal,
  };
}

export async function previewLiquidacionPlatform(input: {
  logisticaId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
}) {
  const periodo = resolvePeriodoAr(input.periodoDesdeKey, input.periodoHastaKey);
  if ("error" in periodo) return periodo;

  const logistica = await prisma.logistica.findUnique({
    where: { id: input.logisticaId },
    select: { id: true, nombre: true, slug: true, precioPorEntrega: true },
  });
  if (!logistica) return { error: "Logística no encontrada" };

  const items = await findEligiblePlatformEnvios({
    logisticaId: logistica.id,
    periodoDesde: periodo.periodoDesde,
    periodoHastaExclusive: periodo.periodoHastaExclusive,
  });

  const precio = Number(logistica.precioPorEntrega);
  const totals = computePlatformTotals(items.length, precio);

  return {
    logistica: {
      id: logistica.id,
      nombre: logistica.nombre,
      slug: logistica.slug,
      precioPorEntrega: precio,
    },
    periodoDesde: periodo.periodoDesde,
    periodoHasta: periodo.periodoHasta,
    periodoDesdeKey: input.periodoDesdeKey,
    periodoHastaKey: input.periodoHastaKey,
    items,
    ...totals,
  };
}

export async function createLiquidacionPlatform(input: {
  logisticaId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
}): Promise<{ id: string } | { error: string }> {
  const periodo = resolvePeriodoAr(input.periodoDesdeKey, input.periodoHastaKey);
  if ("error" in periodo) return periodo;

  const logistica = await prisma.logistica.findUnique({
    where: { id: input.logisticaId },
    select: { id: true, precioPorEntrega: true },
  });
  if (!logistica) return { error: "Logística no encontrada" };

  try {
    const created = await prisma.$transaction(async (tx) => {
      const items = await findEligibleInTx(tx, {
        logisticaId: logistica.id,
        periodoDesde: periodo.periodoDesde,
        periodoHastaExclusive: periodo.periodoHastaExclusive,
      });

      if (items.length === 0) {
        throw new EmptyLiquidacionError();
      }

      // Releer precio dentro de la txn (fuente de verdad servidor)
      const fresh = await tx.logistica.findUniqueOrThrow({
        where: { id: logistica.id },
        select: { precioPorEntrega: true },
      });
      const precioTxn = Number(fresh.precioPorEntrega);
      const totals = computePlatformTotals(items.length, precioTxn);
      const unit = totals.precioUnitarioString;

      const liquidacion = await tx.liquidacionPlatform.create({
        data: {
          logisticaId: logistica.id,
          periodoDesde: periodo.periodoDesde,
          periodoHasta: periodo.periodoHasta,
          cantidadEnvios: totals.cantidadEnvios,
          precioUnitario: totals.precioUnitarioString,
          importeTotal: totals.importeTotalString,
          estado: "BORRADOR",
          items: {
            create: items.map((it) => ({
              envioId: it.envioId,
              entregadoAt: it.entregadoAt,
              precioUnitario: unit,
              importe: unit,
              billingKey: platformBillingKey(it.envioId),
            })),
          },
        },
        select: { id: true },
      });

      return liquidacion;
    });

    return { id: created.id };
  } catch (err) {
    if (err instanceof EmptyLiquidacionError) {
      return { error: "No hay pedidos elegibles en el período" };
    }
    if (isUniqueViolation(err)) {
      return {
        error:
          "Uno o más pedidos ya fueron incluidos en otra liquidación vigente. Reintentá la vista previa.",
      };
    }
    throw err;
  }
}

class EmptyLiquidacionError extends Error {
  constructor() {
    super("EMPTY");
    this.name = "EmptyLiquidacionError";
  }
}

async function findEligibleInTx(
  tx: Prisma.TransactionClient,
  input: {
    logisticaId: string;
    periodoDesde: Date;
    periodoHastaExclusive: Date;
  },
): Promise<EligiblePlatformEnvio[]> {
  return tx.$queryRaw<EligiblePlatformEnvio[]>`
    SELECT
      first_e."envioId" AS "envioId",
      e.codigo AS "codigo",
      e.destinatario AS "destinatario",
      first_e."entregadoAt" AS "entregadoAt"
    FROM (
      SELECT DISTINCT ON (ee."envioId")
        ee."envioId",
        ee."createdAt" AS "entregadoAt"
      FROM "EventoEnvio" ee
      INNER JOIN "Envio" e0 ON e0.id = ee."envioId"
      INNER JOIN "Cliente" c0 ON c0.id = e0."clienteId"
      WHERE ee.estado = CAST('ENTREGADO' AS "EstadoEnvio")
        AND c0."logisticaId" = ${input.logisticaId}
      ORDER BY ee."envioId", ee."createdAt" ASC, ee.id ASC
    ) first_e
    INNER JOIN "Envio" e ON e.id = first_e."envioId"
    WHERE first_e."entregadoAt" >= ${input.periodoDesde}
      AND first_e."entregadoAt" < ${input.periodoHastaExclusive}
      AND NOT EXISTS (
        SELECT 1
        FROM "LiquidacionPlatformItem" i
        WHERE i."envioId" = first_e."envioId"
          AND i."billingKey" IS NOT NULL
      )
    ORDER BY first_e."entregadoAt" ASC
  `;
}

export async function transitionLiquidacionPlatform(input: {
  id: string;
  to: PlatformEstado;
}): Promise<{ success: true } | { error: string }> {
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.liquidacionPlatform.findUnique({
        where: { id: input.id },
        select: { id: true, estado: true },
      });
      if (!current) throw new TransitionError("Liquidación no encontrada");

      assertTransitionPlatform(current.estado, input.to);

      const now = new Date();
      const data: Prisma.LiquidacionPlatformUpdateInput = {
        estado: input.to,
      };

      if (input.to === "EMITIDA") data.emitidaAt = now;
      if (input.to === "PAGADA") data.pagadaAt = now;
      if (input.to === "ANULADA") {
        data.anuladaAt = now;
        await tx.liquidacionPlatformItem.updateMany({
          where: { liquidacionId: current.id },
          data: { billingKey: null },
        });
      }

      await tx.liquidacionPlatform.update({
        where: { id: current.id },
        data,
      });
    });
    return { success: true };
  } catch (err) {
    if (err instanceof TransitionError) return { error: err.message };
    if (err instanceof Error && err.message.startsWith("Transición")) {
      return { error: err.message };
    }
    throw err;
  }
}

class TransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransitionError";
  }
}

export async function getLiquidacionesPlatformKpis(month: {
  gte: Date;
  lt: Date;
}) {
  const metrics = await countPlatformMetricsByLogistica({
    monthGte: month.gte,
    monthLt: month.lt,
  });

  const [emitidas, cobradoMes] = await Promise.all([
    prisma.liquidacionPlatform.aggregate({
      where: { estado: "EMITIDA" },
      _count: { _all: true },
      _sum: { importeTotal: true },
    }),
    prisma.liquidacionPlatform.aggregate({
      where: {
        estado: "PAGADA",
        pagadaAt: { gte: month.gte, lt: month.lt },
      },
      _sum: { importeTotal: true },
    }),
  ]);

  const precios = await prisma.logistica.findMany({
    select: { id: true, precioPorEntrega: true },
  });
  const precioById = new Map(
    precios.map((l) => [l.id, Number(l.precioPorEntrega)]),
  );

  let facturacionPendiente = 0;
  for (const [logisticaId, n] of metrics.sinLiquidarByLogistica) {
    const precio =
      precioById.get(logisticaId) ?? TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS;
    facturacionPendiente += n * precio;
  }

  return {
    sinLiquidar: metrics.sinLiquidarTotal,
    facturacionPendiente,
    emitidasPendientesPago: emitidas._count._all,
    emitidasImporte: Number(emitidas._sum.importeTotal ?? 0),
    totalCobradoMes: Number(cobradoMes._sum.importeTotal ?? 0),
  };
}
