import { createHmac, timingSafeEqual } from "crypto";
import { getTiendanubeConfig } from "@/lib/tiendanube/config";

/**
 * Valida `x-linkedstore-hmac-sha256` con el app secret (raw body).
 * Comparación timing-safe.
 */
export function verifyTiendanubeWebhookHmac(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  appSecret?: string,
): boolean {
  const secret =
    appSecret?.trim() || getTiendanubeConfig().appSecret?.trim() || "";
  if (!secret) return false;
  if (!signatureHeader?.trim()) return false;

  const expected = createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const provided = signatureHeader.trim().toLowerCase();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signTiendanubeWebhookBody(
  rawBody: string,
  appSecret: string,
): string {
  return createHmac("sha256", appSecret).update(rawBody).digest("hex");
}
