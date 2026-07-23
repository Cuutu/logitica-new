import {
  isWhatsAppConfigured,
  templateName,
  whatsAppApiVersion,
  whatsAppTemplateLanguage,
} from "@/lib/whatsapp/config";
import {
  cleanWhatsAppEnvValue,
  formatMetaWhatsAppError,
  validateWhatsAppCredentials,
} from "@/lib/whatsapp/errors";

export type WhatsAppSendResult =
  | { ok: true; messageId?: string }
  | { ok: false; skipped?: boolean; error: string; code?: number };

export async function sendWhatsAppTemplate(input: {
  to: string;
  template: string;
  bodyParams: string[];
}): Promise<WhatsAppSendResult> {
  if (!isWhatsAppConfigured()) {
    return { ok: false, skipped: true, error: "WhatsApp no configurado" };
  }

  if (!input.template) {
    return { ok: false, skipped: true, error: "Template no configurado" };
  }

  const credError = validateWhatsAppCredentials();
  if (credError) {
    return { ok: false, error: credError };
  }

  const token = cleanWhatsAppEnvValue(process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = cleanWhatsAppEnvValue(process.env.WHATSAPP_PHONE_NUMBER_ID);
  const url = `https://graph.facebook.com/${whatsAppApiVersion()}/${phoneNumberId}/messages`;

  const templatePayload: {
    name: string;
    language: { code: string };
    components?: Array<{
      type: "body";
      parameters: Array<{ type: "text"; text: string }>;
    }>;
  } = {
    name: input.template,
    language: { code: whatsAppTemplateLanguage() },
  };

  if (input.bodyParams.length > 0) {
    templatePayload.components = [
      {
        type: "body",
        parameters: input.bodyParams.map((text) => ({
          type: "text",
          text: text.slice(0, 1024),
        })),
      },
    ];
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: input.to,
      type: "template",
      template: templatePayload,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: {
      message?: string;
      type?: string;
      code?: number;
      error_subcode?: number;
      fbtrace_id?: string;
    };
    messages?: { id: string }[];
  };

  if (!res.ok) {
    return {
      ok: false,
      error: formatMetaWhatsAppError(data.error, res.status),
      code: data.error?.code,
    };
  }

  return { ok: true, messageId: data.messages?.[0]?.id };
}

export async function sendWhatsAppForKind(
  kind: "en_camino" | "entregado" | "fallido" | "seguimiento",
  to: string,
  bodyParams: string[],
): Promise<WhatsAppSendResult> {
  return sendWhatsAppTemplate({
    to,
    template: templateName(kind),
    bodyParams,
  });
}
