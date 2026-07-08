type MetaGraphError = {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
  fbtrace_id?: string;
};

/** Quita comillas accidentales en .env (ej. "EAA..."). */
export function cleanWhatsAppEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

export function formatMetaWhatsAppError(
  error: MetaGraphError | undefined,
  status: number,
): string {
  if (!error?.message) return `WhatsApp HTTP ${status}`;

  const code = error.code;
  const msg = error.message;

  if (
    msg === "Authentication Error" ||
    code === 190 ||
    /invalid oauth access token/i.test(msg) ||
    /cannot parse access token/i.test(msg)
  ) {
    return [
      "Token inválido o vencido (Meta: Authentication Error).",
      "Meta Developers → app Test → WhatsApp → API Setup:",
      "copiá Token temporal + Phone number ID del mismo panel.",
      "Reiniciá npm run dev después de cambiar .env.local.",
    ].join(" ");
  }

  if (code === 100 && /phone number id/i.test(msg)) {
    return "Phone Number ID incorrecto. Usá el ID del número sandbox (+1 555…), no el WABA ID ni App ID.";
  }

  if (code === 131031 || /business account locked/i.test(msg)) {
    return [
      "Cuenta WhatsApp Business bloqueada (131031).",
      "Meta aceptó el envío pero falló la entrega.",
      "Business Support Home → apelar / desbloquear WABA.",
      "Sandbox puede quedar inutilizable si la cuenta está locked.",
    ].join(" ");
  }

  if (code === 131030 || /recipient.*not.*valid/i.test(msg) || /not in allowed list/i.test(msg)) {
    return [
      "Número no autorizado en sandbox Meta (131030).",
      "Meta a veces guarda +54 11… sin el 9.",
      "Administrá lista → borrá ambos duplicados → agregá solo +54 9 11… y confirmá en WhatsApp.",
    ].join(" ");
  }

  const suffix = code != null ? ` (código ${code})` : "";
  return `${msg}${suffix}`;
}

export function validateWhatsAppCredentials(): string | null {
  const token = cleanWhatsAppEnvValue(process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = cleanWhatsAppEnvValue(process.env.WHATSAPP_PHONE_NUMBER_ID);

  if (!token) return "WHATSAPP_ACCESS_TOKEN vacío";
  if (!phoneNumberId) return "WHATSAPP_PHONE_NUMBER_ID vacío";
  if (!token.startsWith("EAA") && !token.startsWith("EAAG")) {
    return "WHATSAPP_ACCESS_TOKEN no parece token Meta (debe empezar con EAA…)";
  }
  if (!/^\d+$/.test(phoneNumberId)) {
    return "WHATSAPP_PHONE_NUMBER_ID debe ser solo dígitos (copiá desde API Setup)";
  }

  return null;
}
