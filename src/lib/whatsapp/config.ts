/**
 * WhatsApp es opt-in por costo.
 * Solo envía si WHATSAPP_ENABLED=true y hay token + phone number id.
 */
export function isWhatsAppConfigured() {
  const enabled = process.env.WHATSAPP_ENABLED?.trim().toLowerCase() === "true";
  return Boolean(
    enabled &&
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
}

export function whatsAppApiVersion() {
  return process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
}

export function whatsAppTemplateLanguage() {
  return process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "es_AR";
}

export type WhatsAppTemplateKind =
  | "en_camino"
  | "proximo"
  | "entregado"
  | "fallido"
  | "seguimiento";

export function templateName(kind: WhatsAppTemplateKind) {
  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  if (testTemplate) return testTemplate;

  if (kind === "proximo") {
    // Mismos parámetros que en_camino ({{1}} nombre, {{2}} link): si no hay
    // plantilla propia aprobada en Meta, se reutiliza la de "en camino".
    return (
      process.env.WHATSAPP_TEMPLATE_PROXIMO?.trim() ||
      process.env.WHATSAPP_TEMPLATE_EN_CAMINO?.trim() ||
      ""
    );
  }

  if (kind === "seguimiento") {
    return (
      process.env.WHATSAPP_TEMPLATE_SEGUIMIENTO?.trim() ||
      process.env.WHATSAPP_TEMPLATE_EN_CAMINO?.trim() ||
      ""
    );
  }

  const key =
    kind === "en_camino"
      ? "WHATSAPP_TEMPLATE_EN_CAMINO"
      : kind === "entregado"
        ? "WHATSAPP_TEMPLATE_ENTREGADO"
        : "WHATSAPP_TEMPLATE_FALLIDO";
  return process.env[key]?.trim() || "";
}

export function whatsAppTestTemplate() {
  return process.env.WHATSAPP_TEST_TEMPLATE?.trim() || "hello_world";
}

export function whatsAppTestPhone() {
  return process.env.WHATSAPP_TEST_PHONE?.trim() || "";
}
