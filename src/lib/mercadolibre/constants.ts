/** Máximo de intentos de procesamiento por evento inbox ML. */
export const ML_WEBHOOK_MAX_ATTEMPTS = 8;

/** Lock PROCESSING considerado stale después de este tiempo. */
export const ML_PROCESSING_STALE_MS = 5 * 60_000;

export function mlWebhookBackoffMs(attempt: number): number {
  const base = Math.min(60_000 * 2 ** Math.max(0, attempt - 1), 30 * 60_000);
  return base + Math.floor(Math.random() * 1000);
}
