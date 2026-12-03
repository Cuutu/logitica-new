export function getMercadolibreConfig() {
  const appId = process.env.MERCADOLIBRE_APP_ID?.trim();
  const appSecret = process.env.MERCADOLIBRE_APP_SECRET?.trim();
  const siteId = process.env.MERCADOLIBRE_SITE_ID?.trim() || "MLA";

  return { appId, appSecret, siteId };
}

/**
 * ML Flex: beta privada / parked.
 * Off por defecto. Solo enciende con MERCADOLIBRE_FLEX_ENABLED=true
 * + credenciales. Inbound only — no sync outbound completo.
 */
export function isMercadolibreFlexEnabled() {
  return process.env.MERCADOLIBRE_FLEX_ENABLED === "true";
}

/**
 * Default ON: trae todo shipping con dirección a bandeja.
 * Opt-out Flex-only: MERCADOLIBRE_FLEX_ONLY=true
 */
export function isMercadolibreImportAllShipping() {
  const raw = process.env.MERCADOLIBRE_FLEX_ONLY?.trim().toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return false;
  return true;
}

export function isMercadolibreConfigured() {
  if (!isMercadolibreFlexEnabled()) return false;
  const { appId, appSecret } = getMercadolibreConfig();
  return Boolean(appId && appSecret);
}

export function appBaseUrl() {
  const url = process.env.AUTH_URL?.trim() || "http://localhost:3000";
  return url.replace(/\/$/, "");
}

export function mercadolibreCallbackUrl() {
  return `${appBaseUrl()}/api/integraciones/mercadolibre/callback`;
}

/** URL única configurada en Mercado Libre Developers */
export function mercadolibreWebhookUrl() {
  return (
    process.env.MERCADOLIBRE_WEBHOOK_URL?.trim() ||
    "https://tukit.app/api/webhooks/mercadolibre"
  );
}

export function mercadolibreAuthorizeUrl(state: string) {
  const { appId } = getMercadolibreConfig();
  if (!appId) throw new Error("MERCADOLIBRE_APP_ID no configurado");

  const params = new URLSearchParams({
    response_type: "code",
    client_id: appId,
    redirect_uri: mercadolibreCallbackUrl(),
    state,
  });

  return `https://auth.mercadolibre.com.ar/authorization?${params}`;
}

export const MERCADOLIBRE_API = "https://api.mercadolibre.com";

/** logistic_type Flex = vendedor reparte */
export const MERCADOLIBRE_FLEX_LOGISTIC_TYPE = "self_service";
