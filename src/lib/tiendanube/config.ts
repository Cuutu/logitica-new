export function getTiendanubeConfig() {
  const appId = process.env.TIENDANUBE_APP_ID?.trim();
  const appSecret = process.env.TIENDANUBE_APP_SECRET?.trim();
  const userAgent =
    process.env.TIENDANUBE_USER_AGENT?.trim() ||
    "tukit.app (soporte@tukit.app)";

  return { appId, appSecret, userAgent };
}

export function isTiendanubeConfigured() {
  const { appId, appSecret } = getTiendanubeConfig();
  return Boolean(appId && appSecret);
}

export function tiendanubeApiBase(storeId: string) {
  return `https://api.tiendanube.com/v1/${storeId}`;
}

export function tiendanubeAuthorizeUrl(state: string, storeSlug?: string) {
  const { appId } = getTiendanubeConfig();
  if (!appId) throw new Error("TIENDANUBE_APP_ID no configurado");
  const slug = storeSlug?.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const base = slug
    ? `https://${slug}.mitiendanube.com/admin/apps/${appId}/authorize`
    : `https://www.tiendanube.com/apps/${appId}/authorize`;
  return `${base}?state=${encodeURIComponent(state)}`;
}

export function appBaseUrl() {
  const url = process.env.AUTH_URL?.trim() || "http://localhost:3000";
  return url.replace(/\/$/, "");
}

export function tiendanubeCallbackUrl() {
  return `${appBaseUrl()}/api/integraciones/tiendanube/callback`;
}

export function tiendanubeWebhookUrl(integracionId: string) {
  return `${appBaseUrl()}/api/webhooks/tiendanube/${integracionId}`;
}

/** Eventos que importamos como envío */
export const TIENDANUBE_WEBHOOK_EVENTS = [
  "order/paid",
  "order/cancelled",
] as const;
