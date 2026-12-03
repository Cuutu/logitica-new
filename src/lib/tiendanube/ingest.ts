import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  cancelPedidoStaging,
  findPedidoByExternal,
  listPedidosForOrder,
  upsertPedidoStaging,
} from "@/lib/integraciones/pedido-staging";
import {
  fetchTiendanubeFulfillmentOrders,
  fetchTiendanubeOrder,
  fetchTiendanubeOrders,
  isTiendanubeTemporaryError,
  type TiendanubeFulfillmentOrder,
  type TiendanubeOrder,
} from "@/lib/tiendanube/client";
import {
  canHardCancelEnvio,
  isTerminalEstado,
  needsCancelAlert,
  TN_CANCEL_ALERT_MSG,
  TN_CANCEL_DELIVERED_MSG,
} from "@/lib/tiendanube/cancel-rules";
import {
  isMapSkip,
  mapTiendanubeOrderToEnvio,
  type MappedTiendanubeEnvio,
} from "@/lib/tiendanube/mapper";
import {
  normalizeFulfillmentKey,
  type TnProcessOutcome,
} from "@/lib/tiendanube/results";
import type { EstadoEnvio, Integracion } from "@/generated/prisma/client";

export type IngestResult = TnProcessOutcome;

async function getIntegracionCtx(integracionId: string) {
  const row = await prisma.integracion.findUnique({
    where: { id: integracionId },
    include: { cliente: { select: { logisticaId: true } } },
  });
  if (!row || !row.activa || row.uninstalledAt || row.suspendedAt) {
    return null;
  }
  if (row.plataforma !== "TIENDANUBE") return null;
  return {
    integracion: row,
    accessToken: decryptSecret(row.accessToken),
    logisticaId: row.cliente.logisticaId,
  };
}

async function findEnvioByExternal(
  integracionId: string,
  externalId: string,
  fulfillmentId: string,
) {
  return prisma.envio.findUnique({
    where: {
      integracionId_externalId_externalFulfillmentId: {
        integracionId,
        externalId,
        externalFulfillmentId: normalizeFulfillmentKey(fulfillmentId),
      },
    },
  });
}

async function listEnviosForOrder(integracionId: string, externalId: string) {
  return prisma.envio.findMany({
    where: { integracionId, externalId, origen: "TIENDANUBE" },
  });
}

async function applyCancelToEnvio(
  envio: {
    id: string;
    estado: EstadoEnvio;
    rutaId: string | null;
  },
  motivo: string,
): Promise<TnProcessOutcome> {
  if (envio.estado === "ENTREGADO") {
    await prisma.envio.update({
      where: { id: envio.id },
      data: {
        alertaOperativa: TN_CANCEL_DELIVERED_MSG,
        alertaOperativaAt: new Date(),
      },
    });
    await prisma.eventoEnvio.create({
      data: {
        envioId: envio.id,
        estado: "ENTREGADO",
        nota: TN_CANCEL_DELIVERED_MSG,
      },
    });
    return {
      code: "CANCEL_INCONSISTENCY",
      detail: TN_CANCEL_DELIVERED_MSG,
      envioId: envio.id,
    };
  }

  if (envio.estado === "CANCELADO") {
    return {
      code: "DUPLICATE_NOOP",
      detail: "Ya cancelado",
      envioId: envio.id,
    };
  }

  if (canHardCancelEnvio(envio)) {
    await prisma.$transaction([
      prisma.eventoEnvio.create({
        data: {
          envioId: envio.id,
          estado: "CANCELADO",
          nota: motivo,
        },
      }),
      prisma.envio.update({
        where: { id: envio.id },
        data: {
          estado: "CANCELADO",
          canceladoMotivo: motivo,
          canceladoOrigen: "TIENDANUBE",
          canceladoAt: new Date(),
          rutaId: null,
          orden: null,
          alertaOperativa: null,
          alertaOperativaAt: null,
        },
      }),
    ]);
    return { code: "CANCELLED", detail: motivo, envioId: envio.id };
  }

  if (needsCancelAlert(envio)) {
    await prisma.envio.update({
      where: { id: envio.id },
      data: {
        alertaOperativa: TN_CANCEL_ALERT_MSG,
        alertaOperativaAt: new Date(),
        canceladoMotivo: motivo,
        canceladoOrigen: "TIENDANUBE",
      },
    });
    await prisma.eventoEnvio.create({
      data: {
        envioId: envio.id,
        estado: envio.estado,
        nota: TN_CANCEL_ALERT_MSG,
      },
    });
    return {
      code: "CANCEL_ALERT",
      detail: TN_CANCEL_ALERT_MSG,
      envioId: envio.id,
    };
  }

  return {
    code: "IGNORED_OTHER",
    detail: `Cancel no aplica estado=${envio.estado}`,
    envioId: envio.id,
  };
}

/**
 * Cancela envíos locales y pedidos en bandeja según estado actual en TN.
 */
export async function cancelTiendanubeOrderEnvios(
  integracionId: string,
  order: TiendanubeOrder,
): Promise<TnProcessOutcome[]> {
  const externalId = String(order.id);
  const existing = await listEnviosForOrder(integracionId, externalId);
  const pedidos = await listPedidosForOrder(integracionId, externalId);
  const motivo = `Cancelado en Tiendanube #${order.number ?? order.id}`;

  const outcomes: TnProcessOutcome[] = [];

  for (const pedido of pedidos) {
    const result = await cancelPedidoStaging(pedido, motivo);
    if (result === "cancelled") {
      outcomes.push({
        code: "CANCELLED",
        detail: `Bandeja: ${motivo}`,
        externalOrderId: externalId,
        fulfillmentId: pedido.externalFulfillmentId || undefined,
      });
    }
  }

  for (const envio of existing) {
    outcomes.push(await applyCancelToEnvio(envio, motivo));
  }

  if (outcomes.length === 0) {
    return [
      {
        code: "IGNORED_OTHER",
        detail: "Cancelación sin envío ni pedido local previo",
        externalOrderId: externalId,
      },
    ];
  }

  return outcomes;
}

/**
 * Si ya hay Envio (cliente ya mandó a logística) → actualiza Envio.
 * Si no → upsert bandeja PedidoIntegracion (cliente confirma después).
 */
async function upsertMappedEnvio(
  integracion: Integracion,
  mapped: MappedTiendanubeEnvio,
): Promise<TnProcessOutcome> {
  const fulfillmentKey = normalizeFulfillmentKey(mapped.externalFulfillmentId);
  const existing = await findEnvioByExternal(
    integracion.id,
    mapped.externalId,
    fulfillmentKey,
  );

  if (existing) {
    if (isTerminalEstado(existing.estado)) {
      return {
        code: "DUPLICATE_NOOP",
        detail: `Terminal ${existing.estado}`,
        envioId: existing.id,
        externalOrderId: mapped.externalId,
        fulfillmentId: fulfillmentKey || undefined,
      };
    }

    const updated = await prisma.envio.update({
      where: { id: existing.id },
      data: {
        destinatario: mapped.destinatario,
        telefono: mapped.telefono,
        direccion: mapped.direccion,
        notasEntrega: mapped.notasEntrega,
        externalOrderNumber: mapped.externalOrderNumber,
      },
    });

    return {
      code: "UPDATED",
      detail: "Datos actualizados desde TN",
      envioId: updated.id,
      externalOrderId: mapped.externalId,
      fulfillmentId: fulfillmentKey || undefined,
    };
  }

  const staged = await upsertPedidoStaging({
    clienteId: integracion.clienteId,
    integracionId: integracion.id,
    plataforma: "TIENDANUBE",
    externalId: mapped.externalId,
    externalFulfillmentId: fulfillmentKey,
    externalOrderNumber: mapped.externalOrderNumber,
    destinatario: mapped.destinatario,
    telefono: mapped.telefono,
    direccion: mapped.direccion,
    notasEntrega: mapped.notasEntrega,
  });

  if (staged.kind === "created") {
    return {
      code: "IMPORTED",
      detail: `Pedido en bandeja #${mapped.externalOrderNumber ?? mapped.externalId}`,
      externalOrderId: mapped.externalId,
      fulfillmentId: fulfillmentKey || undefined,
    };
  }

  if (staged.kind === "updated") {
    return {
      code: "UPDATED",
      detail: "Bandeja actualizada desde TN",
      externalOrderId: mapped.externalId,
      fulfillmentId: fulfillmentKey || undefined,
    };
  }

  return {
    code: "DUPLICATE_NOOP",
    detail: "Pedido ya en bandeja o enviado",
    envioId: staged.pedido.envioId ?? undefined,
    externalOrderId: mapped.externalId,
    fulfillmentId: fulfillmentKey || undefined,
  };
}

/**
 * Ingestión única: webhook y reconciliación convergen acá.
 * Siempre re-fetch estado actual de la orden (no confiar solo en event name).
 */
export async function ingestTiendanubeOrder(
  integracionId: string,
  order: TiendanubeOrder,
  options?: { fulfillmentOrders?: TiendanubeFulfillmentOrder[] | null },
): Promise<TnProcessOutcome[]> {
  const ctx = await getIntegracionCtx(integracionId);
  if (!ctx) {
    return [
      {
        code: "PERMANENT_ERROR",
        detail: "Integración inactiva, suspendida o desinstalada",
        externalOrderId: String(order.id),
      },
    ];
  }

  const externalId = String(order.id);

  // Cancelación: estado actual en TN manda
  if (order.status === "cancelled" || order.cancelled_at) {
    return cancelTiendanubeOrderEnvios(integracionId, order);
  }

  if (order.payment_status && order.payment_status !== "paid") {
    return [
      {
        code: "IGNORED_NOT_PAID",
        detail: `Pago: ${order.payment_status}`,
        externalOrderId: externalId,
      },
    ];
  }

  let fos =
    options?.fulfillmentOrders !== undefined
      ? options.fulfillmentOrders
      : null;

  if (fos === null) {
    try {
      fos = await fetchTiendanubeFulfillmentOrders(
        ctx.integracion.storeId,
        ctx.accessToken,
        order.id,
      );
    } catch (err) {
      if (isTiendanubeTemporaryError(err)) {
        throw err; // retry inbox
      }
      fos = [];
    }
  }

  // Consistencia eventual: paid sin FO todavía.
  // Con dirección usable → fallback order-level (legacy).
  // Sin dirección → REQUIRES_ADDRESS_CORRECTION (NO reintentar eternamente).
  // Errores temporales al fetch FO ya se relanzan arriba.
  if (fos && fos.length === 0 && options?.fulfillmentOrders === undefined) {
    const probe = mapTiendanubeOrderToEnvio(order, null);
    if (isMapSkip(probe) && probe.skipCode === "REQUIRES_ADDRESS_CORRECTION") {
      return [
        {
          code: "REQUIRES_ADDRESS_CORRECTION",
          detail: probe.skipReason,
          externalOrderId: String(order.id),
        },
      ];
    }
  }

  const outcomes: TnProcessOutcome[] = [];

  if (fos && fos.length > 0) {
    for (const fo of fos) {
      const mapped = mapTiendanubeOrderToEnvio(order, fo);
      if (isMapSkip(mapped)) {
        if (mapped.skipCode === "CANCELLED") {
          const existing = await findEnvioByExternal(
            integracionId,
            externalId,
            fo.id,
          );
          if (existing) {
            outcomes.push(
              await applyCancelToEnvio(
                existing,
                `FO cancelado en TN: ${fo.id}`,
              ),
            );
          } else {
            const pedido = await findPedidoByExternal(
              integracionId,
              externalId,
              fo.id,
            );
            if (pedido) {
              const result = await cancelPedidoStaging(
                pedido,
                `FO cancelado en TN: ${fo.id}`,
              );
              outcomes.push({
                code: result === "cancelled" ? "CANCELLED" : "DUPLICATE_NOOP",
                detail: mapped.skipReason,
                externalOrderId: externalId,
                fulfillmentId: fo.id,
              });
            } else {
              outcomes.push({
                code: "CANCELLED",
                detail: mapped.skipReason,
                externalOrderId: externalId,
                fulfillmentId: fo.id,
              });
            }
          }
          continue;
        }
        outcomes.push({
          code: mapped.skipCode,
          detail: mapped.skipReason,
          externalOrderId: externalId,
          fulfillmentId: fo.id,
        });
        continue;
      }
      outcomes.push(await upsertMappedEnvio(ctx.integracion, mapped));
    }
  } else {
    // Fallback legacy: una orden = un envío (fulfillmentId="")
    const mapped = mapTiendanubeOrderToEnvio(order, null);
    if (isMapSkip(mapped)) {
      outcomes.push({
        code: mapped.skipCode,
        detail: mapped.skipReason,
        externalOrderId: externalId,
      });
    } else {
      outcomes.push(await upsertMappedEnvio(ctx.integracion, mapped));
    }
  }

  await prisma.integracion.update({
    where: { id: integracionId },
    data: { ultimoSync: new Date() },
  });

  const primary = outcomes[0];
  if (primary?.code === "IMPORTED" || primary?.code === "UPDATED") {
    await logIntegracion({
      integracionId,
      mensaje: `TN #${order.number ?? externalId}: ${primary.code}`,
      detalle: outcomes
        .map((o) => `${o.code}${o.envioId ? `→${o.envioId}` : ""}`)
        .join("; ")
        .slice(0, 500),
    });
  } else if (outcomes.some((o) => o.code.startsWith("CANCEL"))) {
    await logIntegracion({
      integracionId,
      mensaje: `TN cancel #${order.number ?? externalId}`,
      detalle: outcomes.map((o) => o.code).join(","),
    });
  } else if (outcomes.length) {
    await logIntegracion({
      integracionId,
      mensaje: `TN #${order.number ?? externalId}: ${outcomes[0]?.code}`,
      detalle: outcomes[0]?.detail?.slice(0, 300),
    });
  }

  return outcomes;
}

export async function ingestTiendanubeOrderById(
  integracionId: string,
  orderId: string | number,
) {
  const ctx = await getIntegracionCtx(integracionId);
  if (!ctx) {
    return [
      {
        code: "PERMANENT_ERROR" as const,
        detail: "Integración inactiva",
        externalOrderId: String(orderId),
      },
    ];
  }

  const order = await fetchTiendanubeOrder(
    ctx.integracion.storeId,
    ctx.accessToken,
    orderId,
  );
  return ingestTiendanubeOrder(integracionId, order);
}

export type ReconcileSummary = {
  reviewed: number;
  imported: number;
  updated: number;
  ignored: number;
  requiresCorrection: number;
  failed: number;
  cancelled: number;
  outcomes: TnProcessOutcome[];
};

/**
 * Reconciliación 7d = reparación, no importador ciego.
 * Misma ingestión que webhook. Lock anti-solape.
 */
export async function reconcileTiendanubeRecentOrders(
  integracionId: string,
): Promise<ReconcileSummary> {
  const lockId = `reconcile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const staleBefore = new Date(Date.now() - 10 * 60_000);

  const locked = await prisma.integracion.updateMany({
    where: {
      id: integracionId,
      activa: true,
      OR: [
        { reconcileLockedAt: null },
        { reconcileLockedAt: { lt: staleBefore } },
      ],
    },
    data: { reconcileLockedAt: new Date(), reconcileLockId: lockId },
  });

  if (locked.count === 0) {
    return {
      reviewed: 0,
      imported: 0,
      updated: 0,
      ignored: 0,
      requiresCorrection: 0,
      failed: 0,
      cancelled: 0,
      outcomes: [
        {
          code: "DUPLICATE_NOOP",
          detail: "Reconciliación ya en curso",
        },
      ],
    };
  }

  const summary: ReconcileSummary = {
    reviewed: 0,
    imported: 0,
    updated: 0,
    ignored: 0,
    requiresCorrection: 0,
    failed: 0,
    cancelled: 0,
    outcomes: [],
  };

  try {
    const ctx = await getIntegracionCtx(integracionId);
    if (!ctx) {
      summary.failed += 1;
      summary.outcomes.push({
        code: "PERMANENT_ERROR",
        detail: "Integración inactiva",
      });
      return summary;
    }

    const since = new Date();
    since.setDate(since.getDate() - 7);

    const orders = await fetchTiendanubeOrders(
      ctx.integracion.storeId,
      ctx.accessToken,
      { since: since.toISOString() },
    );

    for (const order of orders) {
      summary.reviewed += 1;
      try {
        const outcomes = await ingestTiendanubeOrder(integracionId, order);
        summary.outcomes.push(...outcomes);
        for (const o of outcomes) {
          switch (o.code) {
            case "IMPORTED":
              summary.imported += 1;
              break;
            case "UPDATED":
              summary.updated += 1;
              break;
            case "REQUIRES_ADDRESS_CORRECTION":
              summary.requiresCorrection += 1;
              break;
            case "CANCELLED":
            case "CANCEL_ALERT":
            case "CANCEL_INCONSISTENCY":
              summary.cancelled += 1;
              break;
            case "RETRYABLE_ERROR":
            case "PERMANENT_ERROR":
              summary.failed += 1;
              break;
            default:
              summary.ignored += 1;
          }
        }
      } catch (err) {
        summary.failed += 1;
        const detail = err instanceof Error ? err.message : String(err);
        summary.outcomes.push({
          code: isTiendanubeTemporaryError(err)
            ? "RETRYABLE_ERROR"
            : "PERMANENT_ERROR",
          detail: detail.slice(0, 300),
          externalOrderId: String(order.id),
        });
        await logIntegracion({
          integracionId,
          nivel: "ERROR",
          mensaje: `Reconciliación error pedido ${order.id}`,
          detalle: detail.slice(0, 400),
        });
      }
    }

    await prisma.integracion.update({
      where: { id: integracionId },
      data: { ultimoSync: new Date() },
    });

    await logIntegracion({
      integracionId,
      mensaje: `Reconciliación 7d: ${summary.reviewed} revisados, ${summary.imported} importados, ${summary.updated} upd, ${summary.ignored} ign, ${summary.requiresCorrection} corr, ${summary.failed} fail`,
    });

    return summary;
  } finally {
    await prisma.integracion.updateMany({
      where: { id: integracionId, reconcileLockId: lockId },
      data: { reconcileLockedAt: null, reconcileLockId: null },
    });
  }
}

/** Alias compat UI/actions */
export const syncTiendanubeRecentOrders = reconcileTiendanubeRecentOrders;

/** @deprecated use ingest outcomes — kept for diagnose/tests */
export type LegacyIngestStatus =
  | "created"
  | "skipped"
  | "duplicate"
  | "cancelled";
