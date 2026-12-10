import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { fueEntregaSimulada } from "@/lib/audit";
import { decryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import { appBaseUrl } from "@/lib/tiendanube/config";
import {
  isTiendanubeTemporaryError,
  markTiendanubeOrderDelivered,
  type TiendanubeSyncResult,
} from "@/lib/tiendanube/client";
import {
  TN_OUTBOUND_MAX_ATTEMPTS,
  tnOutboundBackoffMs,
} from "@/lib/tiendanube/constants";

export type OutboundSyncResult = TiendanubeSyncResult & {
  attempts?: number;
};

/**
 * Sync entrega/tracking a TN. Idempotente. No bloquea chofer.
 * Persiste intentos / próximo retry en Envio.
 */
export async function syncTiendanubeEntrega(
  envioId: string,
  options?: {
    trackingStatus?: "dispatched" | "in_transit" | "delivered";
    force?: boolean;
  },
): Promise<OutboundSyncResult> {
  const trackingStatus = options?.trackingStatus ?? "delivered";

  // Entrega de prueba (ubicación simulada): nunca llega a Tiendanube, ni con
  // force ni desde el cron de reintentos, aunque la simulación ya esté apagada.
  if (await fueEntregaSimulada(envioId)) {
    return {
      ok: false,
      skipped: true,
      reason: "Entrega de prueba (ubicación simulada): no se sincroniza",
    };
  }

  const envio = await prisma.envio.findUnique({
    where: { id: envioId },
    include: { integracion: true },
  });

  if (
    !envio ||
    envio.origen !== "TIENDANUBE" ||
    !envio.externalId ||
    !envio.integracion ||
    !envio.integracion.activa ||
    envio.integracion.uninstalledAt ||
    envio.integracion.suspendedAt
  ) {
    return { ok: false, skipped: true, reason: "No aplica sync TN" };
  }

  if (
    !options?.force &&
    envio.tnOutboundEstado === trackingStatus &&
    envio.tnOutboundLastResult === "ok"
  ) {
    return { ok: true, method: "fulfillment", attempts: envio.tnOutboundAttempts };
  }

  if (
    !options?.force &&
    envio.tnOutboundAttempts >= TN_OUTBOUND_MAX_ATTEMPTS &&
    envio.tnOutboundLastResult === "error"
  ) {
    return {
      ok: false,
      error: envio.tnOutboundLastError ?? "Máximo de reintentos outbound",
      attempts: envio.tnOutboundAttempts,
    };
  }

  if (envio.integracion.accessToken === "revoked") {
    return { ok: false, skipped: true, reason: "Credenciales revocadas" };
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(envio.integracion.accessToken);
  } catch {
    return { ok: false, error: "Token inválido" };
  }

  if (accessToken === "revoked") {
    return { ok: false, skipped: true, reason: "Credenciales revocadas" };
  }

  const trackingUrl = `${appBaseUrl()}/seguimiento/${envio.codigo}`;
  const attempts = envio.tnOutboundAttempts + 1;

  try {
    const result = await markTiendanubeOrderDelivered({
      storeId: envio.integracion.storeId,
      accessToken,
      orderId: envio.externalId,
      fulfillmentId: envio.externalFulfillmentId || null,
      trackingUrl,
      trackingCode: envio.codigo,
      address: envio.direccion,
      trackingStatus,
    });

    if (result.ok) {
      await prisma.envio.update({
        where: { id: envioId },
        data: {
          tnOutboundEstado: trackingStatus,
          tnOutboundAt: new Date(),
          tnOutboundAttempts: attempts,
          tnOutboundLastError: null,
          tnOutboundNextRetryAt: null,
          tnOutboundLastResult: "ok",
        },
      });
      await prisma.integracion.update({
        where: { id: envio.integracion.id },
        data: { lastOutboundAt: new Date() },
      });
      await logIntegracion({
        integracionId: envio.integracion.id,
        mensaje: `Outbound TN #${envio.externalId} → ${trackingStatus} (${result.method})`,
        detalle: trackingUrl,
      });
      return { ...result, attempts };
    }

    const errMsg = result.error ?? result.reason ?? "Sync TN falló";
    const retryable = !result.skipped;
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        tnOutboundAttempts: attempts,
        tnOutboundLastError: errMsg.slice(0, 400),
        tnOutboundLastResult: result.skipped ? "skipped" : "error",
        tnOutboundNextRetryAt:
          retryable && attempts < TN_OUTBOUND_MAX_ATTEMPTS
            ? new Date(Date.now() + tnOutboundBackoffMs(attempts))
            : null,
        tnOutboundAt: new Date(),
      },
    });
    await logIntegracion({
      integracionId: envio.integracion.id,
      nivel: "ERROR",
      mensaje: `Sync TN falló pedido #${envio.externalId}`,
      detalle: errMsg.slice(0, 400),
    });
    return { ...result, attempts };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const retryable = isTiendanubeTemporaryError(err);
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        tnOutboundAttempts: attempts,
        tnOutboundLastError: msg.slice(0, 400),
        tnOutboundLastResult: "error",
        tnOutboundNextRetryAt:
          retryable && attempts < TN_OUTBOUND_MAX_ATTEMPTS
            ? new Date(Date.now() + tnOutboundBackoffMs(attempts))
            : null,
        tnOutboundAt: new Date(),
      },
    });
    await logIntegracion({
      integracionId: envio.integracion.id,
      nivel: "ERROR",
      mensaje: `Error sync entrega TN #${envio.externalId}`,
      detalle: msg.slice(0, 400),
    });
    return { ok: false, error: msg, attempts };
  }
}

/** No bloquea respuesta chofer */
export function syncTiendanubeEntregaAsync(envioId: string) {
  after(() => {
    void syncTiendanubeEntrega(envioId);
  });
}

/** Cron: reintentos outbound pendientes. */
export async function processTiendanubeOutboundRetries(limit = 20) {
  const now = new Date();
  const envios = await prisma.envio.findMany({
    where: {
      origen: "TIENDANUBE",
      estado: { in: ["EN_CAMINO", "ENTREGADO", "ASIGNADO"] },
      tnOutboundNextRetryAt: { lte: now },
      tnOutboundLastResult: "error",
      tnOutboundAttempts: { lt: TN_OUTBOUND_MAX_ATTEMPTS },
    },
    take: limit,
    select: { id: true, estado: true },
  });

  let ok = 0;
  let fail = 0;
  for (const e of envios) {
    const status =
      e.estado === "ENTREGADO"
        ? "delivered"
        : e.estado === "EN_CAMINO"
          ? "in_transit"
          : "dispatched";
    const r = await syncTiendanubeEntrega(e.id, { trackingStatus: status });
    if (r.ok) ok += 1;
    else fail += 1;
  }
  return { claimed: envios.length, ok, fail };
}
