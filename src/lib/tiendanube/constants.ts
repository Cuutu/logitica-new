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
 * Importar todo shipping (default ON).
 * Cliente filtra en bandeja. Opt-out: TIENDANUBE_IMPORT_ALL_SHIPPING=false
 * (vuelve a saltar Correo/Andreani/OCA/retiro).
 */
export function isTnImportAllShipping(): boolean {
  const raw = process.env.TIENDANUBE_IMPORT_ALL_SHIPPING?.trim().toLowerCase();
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return true;
}

export function requireTnAppSecret(): string {
  const secret = getTiendanubeConfig().appSecret?.trim();
  if (!secret) throw new Error("TIENDANUBE_APP_SECRET no configurado");
  return secret;
}
