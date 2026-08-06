import { getTiendanubeConfig } from "@/lib/tiendanube/config";

/** Max intentos inbox webhook. */
export const TN_WEBHOOK_MAX_ATTEMPTS = 8;

/** Stale PROCESSING recovery (ms). */
export const TN_PROCESSING_STALE_MS = 5 * 60 * 1000;

/** Backoff exponencial con jitter leve. */
export function tnWebhookBackoffMs(attempt: number): number {
  const base = Math.min(60_000 * 2 ** Math.max(0, attempt - 1), 60 * 60_000);
  const jitter = Math.floor(Math.random() * 5_000);
  return base + jitter;
}

export function tnOutboundBackoffMs(attempt: number): number {
  return tnWebhookBackoffMs(attempt);
}

export const TN_OUTBOUND_MAX_ATTEMPTS = 8;

/**
 * Override import-all: solo salta filtros de shipping.
 * Nunca salta tenant, pago, cancelación ni dirección.
 */
export function isTnImportAllShipping(): boolean {
  return process.env.TIENDANUBE_IMPORT_ALL_SHIPPING === "true";
}

export function requireTnAppSecret(): string {
  const secret = getTiendanubeConfig().appSecret?.trim();
  if (!secret) throw new Error("TIENDANUBE_APP_SECRET no configurado");
  return secret;
}
