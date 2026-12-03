import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  ML_PROCESSING_STALE_MS,
  ML_WEBHOOK_MAX_ATTEMPTS,
  mlWebhookBackoffMs,
} from "@/lib/mercadolibre/constants";
import { getMercadolibreConfig } from "@/lib/mercadolibre/config";
import {
  handleMercadolibreWebhook,
  type IngestResult,
} from "@/lib/mercadolibre/ingest";
import type { MercadolibreNotification } from "@/lib/mercadolibre/client";
import type {
  IntegracionProcesoResultado,
  IntegracionWebhookEstado,
  Prisma,
} from "@/generated/prisma/client";

const RETRYABLE_VALIDATION_ERRORS = new Set(["integracion_no_vinculada"]);

function isPermanentValidationError(reason: string) {
  return !RETRYABLE_VALIDATION_ERRORS.has(reason);
}

const ACTIVE_DEDUPE_STATES: IntegracionWebhookEstado[] = [
  "PENDING",
  "PROCESSING",
  "PROCESSED",
  "RETRYING",
];

export function captureMercadolibreWebhookHeaders(
  request: Request,
): Prisma.InputJsonValue {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  return headers;
}

export function parseMercadolibreNotification(
  rawBody: string,
): MercadolibreNotification | null {
  try {
    return JSON.parse(rawBody) as MercadolibreNotification;
  } catch {
    return null;
  }
}

export function mercadolibreWebhookDedupeKey(
  notification: MercadolibreNotification,
): string | null {
  if (!notification.user_id || !notification.resource || !notification.topic) {
    return null;
  }
  const sent = notification.sent?.trim() ?? "";
  return `${notification.user_id}|${notification.topic}|${notification.resource}|${sent}`;
}

export type MercadolibreWebhookValidation =
  | {
      ok: true;
      integracionId: string;
      logisticaId: string;
      notification: MercadolibreNotification;
    }
  | {
      ok: false;
      reason: string;
      notification: MercadolibreNotification | null;
    };

export async function validateMercadolibreWebhook(
  notification: MercadolibreNotification | null,
): Promise<MercadolibreWebhookValidation> {
  if (!notification) {
    return { ok: false, reason: "json_invalido", notification: null };
  }

  const { appId } = getMercadolibreConfig();
  if (!appId) {
    return { ok: false, reason: "app_id_no_configurado", notification };
  }

  if (notification.application_id == null) {
    return { ok: false, reason: "application_id_ausente", notification };
  }

  if (String(notification.application_id) !== appId) {
    return { ok: false, reason: "application_id_invalido", notification };
  }

  if (!notification.user_id) {
    return { ok: false, reason: "user_id_ausente", notification };
  }

  if (!notification.resource?.trim()) {
    return { ok: false, reason: "resource_ausente", notification };
  }

  const integracion = await prisma.integracion.findUnique({
    where: {
      plataforma_storeId: {
        plataforma: "MERCADOLIBRE",
        storeId: String(notification.user_id),
      },
    },
    select: {
      id: true,
      activa: true,
      cliente: { select: { logisticaId: true } },
    },
  });

  if (!integracion) {
    return { ok: false, reason: "integracion_no_vinculada", notification };
  }

  if (!integracion.activa) {
    return { ok: false, reason: "integracion_inactiva", notification };
  }

  return {
    ok: true,
    integracionId: integracion.id,
    logisticaId: integracion.cliente.logisticaId,
    notification,
  };
}

export async function enqueueMercadolibreWebhook(input: {
  rawBody: string;
  headers: Prisma.InputJsonValue;
}): Promise<{
  eventId: string;
  duplicate: boolean;
  schedule: boolean;
  canonicalEventId: string;
}> {
  const notification = parseMercadolibreNotification(input.rawBody);
  const validation = await validateMercadolibreWebhook(notification);
  const dedupeKey =
    validation.notification != null
      ? mercadolibreWebhookDedupeKey(validation.notification)
      : null;

  let canonicalId: string | null = null;
  if (dedupeKey) {
    const canonical = await prisma.mercadolibreWebhookInbox.findFirst({
      where: {
        dedupeKey,
        receptionDuplicate: false,
        estado: { in: ACTIVE_DEDUPE_STATES },
      },
      orderBy: { receivedAt: "asc" },
      select: { id: true },
    });
    canonicalId = canonical?.id ?? null;
  }

  const parsed = validation.notification;
  const retryableValidation =
    !validation.ok && !isPermanentValidationError(validation.reason);
  const row = await prisma.mercadolibreWebhookInbox.create({
    data: {
      integracionId: validation.ok ? validation.integracionId : null,
      logisticaId: validation.ok ? validation.logisticaId : null,
      rawBody: input.rawBody,
      headers: input.headers,
      applicationId:
        parsed?.application_id != null
          ? String(parsed.application_id)
          : null,
      userId: parsed?.user_id != null ? String(parsed.user_id) : null,
      topic: parsed?.topic ?? null,
      resource: parsed?.resource ?? null,
      notificationSent: parsed?.sent ?? null,
      notificationReceived: parsed?.received ?? null,
      notificationAttempts: parsed?.attempts ?? null,
      validationError: validation.ok ? null : validation.reason,
      dedupeKey,
      receptionDuplicate: Boolean(canonicalId),
      duplicateOfId: canonicalId,
      estado:
        validation.ok && !canonicalId
          ? "PENDING"
          : retryableValidation
            ? "PENDING"
            : "IGNORED",
      resultado: validation.ok
        ? canonicalId
          ? "DUPLICATE_NOOP"
          : null
        : retryableValidation
          ? null
          : "IGNORED_OTHER",
      resultadoDetalle: validation.ok
        ? canonicalId
          ? "Recepción duplicada"
          : null
        : validation.reason,
      processedAt:
        validation.ok && !canonicalId
          ? undefined
          : retryableValidation
            ? undefined
            : new Date(),
      nextAttemptAt:
        (validation.ok && !canonicalId) || retryableValidation
          ? new Date()
          : null,
    },
  });

  if (validation.ok) {
    await prisma.integracion.update({
      where: { id: validation.integracionId },
      data: { lastWebhookAt: new Date() },
    });
  }

  return {
    eventId: row.id,
    duplicate: Boolean(canonicalId),
    schedule:
      (validation.ok && !canonicalId) ||
      (retryableValidation && !canonicalId),
    canonicalEventId: canonicalId ?? row.id,
  };
}

export function scheduleMercadolibreWebhookProcessing(eventId: string) {
  after(() => {
    void processMercadolibreWebhookInbox(eventId).catch((err) => {
      console.error("[ml-webhook]", eventId, err);
    });
  });
}

async function claimMercadolibreEvent(eventId: string, lockId: string) {
  const staleBefore = new Date(Date.now() - ML_PROCESSING_STALE_MS);
  const now = new Date();

  const claimed = await prisma.mercadolibreWebhookInbox.updateMany({
    where: {
      id: eventId,
      receptionDuplicate: false,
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

async function finishMercadolibreEvent(
  eventId: string,
  data: {
    estado: IntegracionWebhookEstado;
    resultado?: IntegracionProcesoResultado | null;
    resultadoDetalle?: string | null;
    lastError?: string | null;
    nextAttemptAt?: Date | null;
  },
) {
  await prisma.mercadolibreWebhookInbox.update({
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

function mapIngestResult(result: IngestResult): {
  resultado: IntegracionProcesoResultado;
  detalle: string;
  ignored: boolean;
} {
  switch (result.status) {
    case "created":
      return {
        resultado: "IMPORTED",
        detalle: result.externalId,
        ignored: false,
      };
    case "updated":
      return {
        resultado: "UPDATED",
        detalle: result.externalId,
        ignored: false,
      };
    case "duplicate":
      return {
        resultado: "DUPLICATE_NOOP",
        detalle: result.externalId,
        ignored: true,
      };
    case "state_applied":
      return {
        resultado: "UPDATED",
        detalle: `${result.externalId}:${result.estado}`,
        ignored: false,
      };
    case "state_noop":
      return {
        resultado: "DUPLICATE_NOOP",
        detalle: result.reason,
        ignored: true,
      };
    case "carrier_transfer":
      return {
        resultado: "UPDATED",
        detalle: result.detail,
        ignored: false,
      };
    case "status_unmapped":
      return {
        resultado: "IGNORED_OTHER",
        detalle: result.alerted
          ? `status_no_mapeado:${result.mlStatus}${result.mlSubstatus ? `/${result.mlSubstatus}` : ""}`
          : `status_prep:${result.mlStatus}`,
        ignored: !result.alerted,
      };
    case "cancelled":
      return {
        resultado: "CANCELLED",
        detalle: result.externalId,
        ignored: false,
      };
    case "skipped":
      return {
        resultado: "IGNORED_OTHER",
        detalle: result.reason,
        ignored: true,
      };
    default:
      return {
        resultado: "IGNORED_OTHER",
        detalle: "unknown",
        ignored: true,
      };
  }
}

function isRetryableMercadolibreError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  return /HTTP 429|HTTP 5\d\d|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
}

export async function processMercadolibreWebhookInbox(
  eventId: string,
): Promise<{ ok: boolean; skipped?: boolean }> {
  const lockId = `ml-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const claimed = await claimMercadolibreEvent(eventId, lockId);
  if (!claimed) return { ok: true, skipped: true };

  const row = await prisma.mercadolibreWebhookInbox.findUnique({
    where: { id: eventId },
    include: {
      integracion: {
        include: { cliente: { select: { logisticaId: true } } },
      },
    },
  });

  if (!row) return { ok: false };

  let integracionId = row.integracionId;
  let logisticaId = row.logisticaId;
  let validationError = row.validationError;

  if (
    validationError &&
    isPermanentValidationError(validationError)
  ) {
    await finishMercadolibreEvent(eventId, {
      estado: "IGNORED",
      resultado: "IGNORED_OTHER",
      resultadoDetalle: validationError,
    });
    return { ok: true };
  }

  if (validationError === "integracion_no_vinculada") {
    const notification = parseMercadolibreNotification(row.rawBody);
    const validation = await validateMercadolibreWebhook(notification);
    if (!validation.ok) {
      await finishMercadolibreEvent(eventId, {
        estado: "RETRYING",
        resultado: "RETRYABLE_ERROR",
        resultadoDetalle: validation.reason,
        lastError: validation.reason,
        nextAttemptAt: new Date(Date.now() + mlWebhookBackoffMs(row.attempts)),
      });
      return { ok: false };
    }
    await prisma.mercadolibreWebhookInbox.update({
      where: { id: eventId },
      data: {
        integracionId: validation.integracionId,
        logisticaId: validation.logisticaId,
        validationError: null,
      },
    });
    integracionId = validation.integracionId;
    logisticaId = validation.logisticaId;
    validationError = null;
  }

  if (validationError || !integracionId) {
    await finishMercadolibreEvent(eventId, {
      estado: "IGNORED",
      resultado: "IGNORED_OTHER",
      resultadoDetalle: validationError ?? "sin_integracion",
    });
    return { ok: true };
  }

  if (
    logisticaId &&
    row.integracion &&
    logisticaId !== row.integracion.cliente.logisticaId
  ) {
    await finishMercadolibreEvent(eventId, {
      estado: "FAILED",
      resultado: "PERMANENT_ERROR",
      resultadoDetalle: "Tenant mismatch",
      lastError: "logisticaId no coincide con integración",
    });
    return { ok: false };
  }

  const notification = parseMercadolibreNotification(row.rawBody);
  if (!notification) {
    await finishMercadolibreEvent(eventId, {
      estado: "FAILED",
      resultado: "PERMANENT_ERROR",
      resultadoDetalle: "json_invalido",
      lastError: "Payload crudo no parseable",
    });
    return { ok: false };
  }

  try {
    const handled = await handleMercadolibreWebhook(notification, {
      inboxEventId: eventId,
    });
    if (!handled.ok) {
      await finishMercadolibreEvent(eventId, {
        estado: "IGNORED",
        resultado: "IGNORED_OTHER",
        resultadoDetalle: handled.error ?? "handler_rejected",
      });
      return { ok: true };
    }

    if ("ignored" in handled && handled.ignored) {
      await finishMercadolibreEvent(eventId, {
        estado: "IGNORED",
        resultado: "IGNORED_OTHER",
        resultadoDetalle: row.topic ?? "topic_ignorado",
      });
      return { ok: true };
    }

    const mapped = handled.result
      ? mapIngestResult(handled.result)
      : {
          resultado: "IGNORED_OTHER" as const,
          detalle: "sin_resultado",
          ignored: true,
        };

    await finishMercadolibreEvent(eventId, {
      estado: mapped.ignored ? "IGNORED" : "PROCESSED",
      resultado: mapped.resultado,
      resultadoDetalle: mapped.detalle,
      lastError: null,
      nextAttemptAt: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(
      0,
      400,
    );
    const attempts = row.attempts;
    const retryable = isRetryableMercadolibreError(err);

    if (retryable && attempts < ML_WEBHOOK_MAX_ATTEMPTS) {
      await finishMercadolibreEvent(eventId, {
        estado: "RETRYING",
        resultado: "RETRYABLE_ERROR",
        resultadoDetalle: msg,
        lastError: msg,
        nextAttemptAt: new Date(Date.now() + mlWebhookBackoffMs(attempts)),
      });
      return { ok: false };
    }

    await finishMercadolibreEvent(eventId, {
      estado: "FAILED",
      resultado: "PERMANENT_ERROR",
      resultadoDetalle: msg,
      lastError: msg,
      nextAttemptAt: null,
    });
    await logIntegracion({
      integracionId: integracionId ?? row.integracionId!,
      nivel: "ERROR",
      mensaje: `Webhook ML inbox falló (${row.topic ?? "?"})`,
      detalle: msg,
    });
    return { ok: false };
  }
}

/** Reintenta filas con integración aún no vinculada (OAuth pendiente). */
export async function revalidateMercadolibrePendingWebhooks(limit = 20) {
  const since = new Date();
  since.setDate(since.getDate() - 7);

  const rows = await prisma.mercadolibreWebhookInbox.findMany({
    where: {
      validationError: "integracion_no_vinculada",
      receptionDuplicate: false,
      receivedAt: { gte: since },
      estado: { in: ["PENDING", "RETRYING"] },
    },
    orderBy: { receivedAt: "asc" },
    take: limit,
    select: { id: true },
  });

  let requeued = 0;
  for (const row of rows) {
    await prisma.mercadolibreWebhookInbox.update({
      where: { id: row.id },
      data: {
        estado: "PENDING",
        nextAttemptAt: new Date(),
      },
    });
    const r = await processMercadolibreWebhookInbox(row.id);
    if (r.ok) requeued += 1;
  }

  return { scanned: rows.length, requeued };
}

/** Worker/cron: drenar PENDING/RETRYING + recuperar PROCESSING stale. */
export async function processMercadolibreWebhookQueue(limit = 20) {
  await revalidateMercadolibrePendingWebhooks(Math.min(limit, 10));
  const now = new Date();
  const staleBefore = new Date(Date.now() - ML_PROCESSING_STALE_MS);

  const batch = await prisma.mercadolibreWebhookInbox.findMany({
    where: {
      receptionDuplicate: false,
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
    const r = await processMercadolibreWebhookInbox(item.id);
    if (r.ok) processed += 1;
    else failed += 1;
  }

  return { claimed: batch.length, processed, failed };
}

export async function reprocessMercadolibreWebhookInbox(eventId: string) {
  await prisma.mercadolibreWebhookInbox.update({
    where: { id: eventId },
    data: {
      estado: "PENDING",
      nextAttemptAt: new Date(),
      lastError: null,
      processingLockedAt: null,
      processingLockId: null,
      processedAt: null,
      resultado: null,
      resultadoDetalle: null,
      receptionDuplicate: false,
      duplicateOfId: null,
    },
  });
  return processMercadolibreWebhookInbox(eventId);
}

export async function replayMercadolibreWebhookSequence(eventIds: string[]) {
  const results: { eventId: string; ok: boolean; skipped?: boolean }[] = [];
  for (const eventId of eventIds) {
    const r = await reprocessMercadolibreWebhookInbox(eventId);
    results.push({ eventId, ...r });
  }
  return results;
}
