import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  TN_PROCESSING_STALE_MS,
  TN_WEBHOOK_MAX_ATTEMPTS,
  tnWebhookBackoffMs,
} from "@/lib/tiendanube/constants";
import { ingestTiendanubeOrderById } from "@/lib/tiendanube/ingest";
import {
  deactivateTiendanubeIntegracion,
  resumeTiendanubeIntegracion,
  suspendTiendanubeIntegracion,
} from "@/lib/tiendanube/lifecycle";
import { isTiendanubeTemporaryError } from "@/lib/tiendanube/client";
import type {
  IntegracionProcesoResultado,
  IntegracionWebhookEstado,
  Prisma,
} from "@/generated/prisma/client";

export type TnWebhookPayload = {
  store_id?: number | string;
  event?: string;
  id?: number | string;
};

function sanitizePayload(payload: TnWebhookPayload): Prisma.InputJsonValue {
  return {
    store_id: payload.store_id ?? null,
    event: payload.event ?? null,
    id: payload.id ?? null,
  };
}

function dedupeKey(
  storeId: string,
  event: string,
  orderId: string | null,
): string {
  return `${storeId}|${event}|${orderId ?? ""}`;
}

/**
 * Persiste evento inbox. No procesa. Idempotente a nivel recepción (dedupe reciente).
 */
export async function enqueueTiendanubeWebhook(input: {
  integracionId: string;
  logisticaId: string;
  storeId: string;
  payload: TnWebhookPayload;
}): Promise<{ eventId: string; duplicate: boolean }> {
  const event = String(input.payload.event ?? "").trim();
  const orderId =
    input.payload.id != null ? String(input.payload.id) : null;
  const key = dedupeKey(input.storeId, event, orderId);

  // Dedupe recepción 2 min (auditoría: se puede reprocess manual)
  const recent = await prisma.integracionWebhookEvent.findFirst({
    where: {
      dedupeKey: key,
      receivedAt: { gte: new Date(Date.now() - 2 * 60_000) },
      estado: { in: ["PENDING", "PROCESSING", "PROCESSED", "RETRYING"] },
    },
    select: { id: true },
  });

  if (recent) {
    await prisma.integracion.update({
      where: { id: input.integracionId },
      data: { lastWebhookAt: new Date() },
    });
    return { eventId: recent.id, duplicate: true };
  }

  const row = await prisma.integracionWebhookEvent.create({
    data: {
      integracionId: input.integracionId,
      logisticaId: input.logisticaId,
      plataforma: "TIENDANUBE",
      event,
      storeId: input.storeId,
      externalOrderId: orderId,
      payload: sanitizePayload(input.payload),
      estado: "PENDING",
      dedupeKey: key,
      nextAttemptAt: new Date(),
    },
  });

  await prisma.integracion.update({
    where: { id: input.integracionId },
    data: { lastWebhookAt: new Date() },
  });

  return { eventId: row.id, duplicate: false };
}

/** Programa process después de responder HTTP (Next after). */
export function scheduleTiendanubeWebhookProcessing(eventId: string) {
  after(() => {
    void processTiendanubeWebhookEvent(eventId).catch((err) => {
      console.error("[tn-webhook]", eventId, err);
    });
  });
}

async function claimEvent(eventId: string, lockId: string) {
  const staleBefore = new Date(Date.now() - TN_PROCESSING_STALE_MS);
  const now = new Date();

  const claimed = await prisma.integracionWebhookEvent.updateMany({
    where: {
      id: eventId,
      OR: [
        { estado: { in: ["PENDING", "RETRYING"] } },
        {
          estado: "PROCESSING",
          processingLockedAt: { lt: staleBefore },
        },
      ],
      AND: [
        {
          OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
        },
      ],
    },
    data: {
      estado: "PROCESSING",
      processingLockedAt: now,
      processingLockId: lockId,
      attempts: { increment: 1 },
    },
  });

  return claimed.count === 1;
}

async function finishEvent(
  eventId: string,
  data: {
    estado: IntegracionWebhookEstado;
    resultado?: IntegracionProcesoResultado | null;
    resultadoDetalle?: string | null;
    lastError?: string | null;
    nextAttemptAt?: Date | null;
  },
) {
  await prisma.integracionWebhookEvent.update({
    where: { id: eventId },
    data: {
      ...data,
      processedAt:
        data.estado === "PROCESSED" || data.estado === "IGNORED"
          ? new Date()
          : undefined,
      processingLockedAt: null,
      processingLockId: null,
    },
  });
}

function pickPrimaryResult(
  outcomes: { code: IntegracionProcesoResultado; detail?: string }[],
): {
  resultado: IntegracionProcesoResultado;
  detalle: string;
  ignored: boolean;
} {
  if (!outcomes.length) {
    return {
      resultado: "IGNORED_OTHER",
      detalle: "Sin outcomes",
      ignored: true,
    };
  }
  const priority: IntegracionProcesoResultado[] = [
    "RETRYABLE_ERROR",
    "PERMANENT_ERROR",
    "IMPORTED",
    "UPDATED",
    "CANCELLED",
    "CANCEL_ALERT",
    "CANCEL_INCONSISTENCY",
    "REQUIRES_ADDRESS_CORRECTION",
    "DUPLICATE_NOOP",
  ];
  for (const p of priority) {
    const hit = outcomes.find((o) => o.code === p);
    if (hit) {
      return {
        resultado: hit.code,
        detalle: outcomes.map((o) => `${o.code}:${o.detail ?? ""}`).join(" | ").slice(0, 500),
        ignored:
          hit.code.startsWith("IGNORED") || hit.code === "DUPLICATE_NOOP",
      };
    }
  }
  const first = outcomes[0]!;
  return {
    resultado: first.code,
    detalle: first.detail ?? first.code,
    ignored: first.code.startsWith("IGNORED"),
  };
}

export async function processTiendanubeWebhookEvent(
  eventId: string,
): Promise<{ ok: boolean; skipped?: boolean }> {
  const lockId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const claimed = await claimEvent(eventId, lockId);
  if (!claimed) return { ok: true, skipped: true };

  const row = await prisma.integracionWebhookEvent.findUnique({
    where: { id: eventId },
    include: {
      integracion: {
        include: { cliente: { select: { logisticaId: true } } },
      },
    },
  });

  if (!row) return { ok: false };

  // Tenant: evento debe pertenecer a la logística de la integración
  if (row.logisticaId !== row.integracion.cliente.logisticaId) {
    await finishEvent(eventId, {
      estado: "FAILED",
      resultado: "PERMANENT_ERROR",
      resultadoDetalle: "Tenant mismatch",
      lastError: "logisticaId no coincide con integración",
    });
    return { ok: false };
  }

  const event = row.event;
  const orderId = row.externalOrderId;

  try {
    if (
      event === "app/uninstalled" ||
      event === "app/suspended" ||
      event === "app/resumed"
    ) {
      if (event === "app/uninstalled") {
        await deactivateTiendanubeIntegracion(row.integracionId, "uninstalled");
      } else if (event === "app/suspended") {
        await suspendTiendanubeIntegracion(row.integracionId);
      } else {
        await resumeTiendanubeIntegracion(row.integracionId);
      }
      await finishEvent(eventId, {
        estado: "PROCESSED",
        resultado: "UPDATED",
        resultadoDetalle: event,
      });
      return { ok: true };
    }

    if (
      !row.integracion.activa ||
      row.integracion.uninstalledAt ||
      row.integracion.suspendedAt
    ) {
      await finishEvent(eventId, {
        estado: "IGNORED",
        resultado: "IGNORED_OTHER",
        resultadoDetalle: "Integración inactiva/suspendida/desinstalada",
      });
      return { ok: true };
    }

    if (!orderId) {
      await finishEvent(eventId, {
        estado: "IGNORED",
        resultado: "IGNORED_OTHER",
        resultadoDetalle: "Sin id de pedido",
      });
      return { ok: true };
    }

    // Siempre re-consultar orden actual (paid y cancelled)
    if (
      event === "order/paid" ||
      event === "order/cancelled" ||
      event === "order/updated" ||
      event.startsWith("order/")
    ) {
      const outcomes = await ingestTiendanubeOrderById(
        row.integracionId,
        orderId,
      );
      const primary = pickPrimaryResult(outcomes);

      if (primary.resultado === "RETRYABLE_ERROR") {
        throw new Error(primary.detalle);
      }

      await finishEvent(eventId, {
        estado: primary.ignored ? "IGNORED" : "PROCESSED",
        resultado: primary.resultado,
        resultadoDetalle: primary.detalle,
        lastError: null,
        nextAttemptAt: null,
      });
      return { ok: true };
    }

    await finishEvent(eventId, {
      estado: "IGNORED",
      resultado: "IGNORED_OTHER",
      resultadoDetalle: `Evento no manejado: ${event}`,
    });
    await logIntegracion({
      integracionId: row.integracionId,
      mensaje: `Webhook ignorado: ${event}`,
      detalle: orderId ?? undefined,
    });
    return { ok: true };
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(
      0,
      400,
    );
    const attempts = row.attempts; // already incremented
    const retryable =
      isTiendanubeTemporaryError(err) ||
      (err as { retryable?: boolean })?.retryable === true ||
      /fulfillment|temporal|timeout|ECONNRESET|aún no/i.test(msg);

    if (retryable && attempts < TN_WEBHOOK_MAX_ATTEMPTS) {
      await finishEvent(eventId, {
        estado: "RETRYING",
        resultado: "RETRYABLE_ERROR",
        resultadoDetalle: msg,
        lastError: msg,
        nextAttemptAt: new Date(Date.now() + tnWebhookBackoffMs(attempts)),
      });
      return { ok: false };
    }

    await finishEvent(eventId, {
      estado: "FAILED",
      resultado: "PERMANENT_ERROR",
      resultadoDetalle: msg,
      lastError: msg,
      nextAttemptAt: null,
    });
    await logIntegracion({
      integracionId: row.integracionId,
      nivel: "ERROR",
      mensaje: `Webhook falló (${event})`,
      detalle: msg,
    });
    return { ok: false };
  }
}

/** Worker/cron: drenar PENDING/RETRYING + recuperar PROCESSING stale. */
export async function processTiendanubeWebhookQueue(limit = 20) {
  const now = new Date();
  const staleBefore = new Date(Date.now() - TN_PROCESSING_STALE_MS);

  const batch = await prisma.integracionWebhookEvent.findMany({
    where: {
      plataforma: "TIENDANUBE",
      OR: [
        {
          estado: { in: ["PENDING", "RETRYING"] },
          OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
        },
        {
          estado: "PROCESSING",
          processingLockedAt: { lt: staleBefore },
        },
      ],
    },
    orderBy: { receivedAt: "asc" },
    take: limit,
    select: { id: true },
  });

  let processed = 0;
  let failed = 0;
  for (const item of batch) {
    const r = await processTiendanubeWebhookEvent(item.id);
    if (r.ok) processed += 1;
    else failed += 1;
  }

  return { claimed: batch.length, processed, failed };
}

export async function reprocessTiendanubeWebhookEvent(eventId: string) {
  await prisma.integracionWebhookEvent.update({
    where: { id: eventId },
    data: {
      estado: "PENDING",
      nextAttemptAt: new Date(),
      lastError: null,
      processingLockedAt: null,
      processingLockId: null,
    },
  });
  return processTiendanubeWebhookEvent(eventId);
}
