import { prisma } from "@/lib/prisma";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { sendWhatsAppForKind } from "@/lib/whatsapp/client";
import { isWhatsAppConfigured } from "@/lib/whatsapp/config";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";

async function loadEnvioForNotify(envioId: string) {
  return prisma.envio.findUnique({
    where: { id: envioId },
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      telefono: true,
      estado: true,
    },
  });
}

export async function notifyEnvioEnCamino(envioId: string) {
  if (!isWhatsAppConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForNotify(envioId);
  if (!envio?.telefono) return { skipped: true as const, reason: "Sin teléfono" };

  // Rate-limit: ya hubo EN_CAMINO antes de este ciclo (no reenviar el mismo día)
  const prior = await prisma.eventoEnvio.count({
    where: {
      envioId,
      estado: "EN_CAMINO",
      createdAt: { lt: new Date(Date.now() - 15_000) },
    },
  });
  if (prior > 0) {
    return { skipped: true as const, reason: "Ya avisado" };
  }

  const to = normalizeWhatsAppPhone(envio.telefono);
  if (!to) return { skipped: true as const, reason: "Teléfono inválido" };

  const tracking = buildTrackingUrl(envio.codigo);
  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  const result = await sendWhatsAppForKind(
    "en_camino",
    to,
    testTemplate ? [] : [envio.destinatario.split(" ")[0] || envio.destinatario, tracking],
  );

  if (!result.ok && !result.skipped) {
    console.error("[whatsapp:en_camino]", envio.codigo, result.error);
  }

  return result;
}

/**
 * Aviso "tu pedido está cerca". La idempotencia la maneja el llamador
 * (Envio.avisoProximoAt), no hay rate-limit por eventos acá.
 */
export async function notifyEnvioProximo(envioId: string) {
  if (!isWhatsAppConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForNotify(envioId);
  if (!envio?.telefono) return { skipped: true as const, reason: "Sin teléfono" };

  const to = normalizeWhatsAppPhone(envio.telefono);
  if (!to) return { skipped: true as const, reason: "Teléfono inválido" };

  const tracking = buildTrackingUrl(envio.codigo);
  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  const result = await sendWhatsAppForKind(
    "proximo",
    to,
    testTemplate ? [] : [envio.destinatario.split(" ")[0] || envio.destinatario, tracking],
  );

  if (!result.ok && !result.skipped) {
    console.error("[whatsapp:proximo]", envio.codigo, result.error);
  }

  return result;
}

export async function notifyEnvioEntregado(envioId: string) {
  if (!isWhatsAppConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForNotify(envioId);
  if (!envio?.telefono) return { skipped: true as const, reason: "Sin teléfono" };

  const to = normalizeWhatsAppPhone(envio.telefono);
  if (!to) return { skipped: true as const, reason: "Teléfono inválido" };

  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  const result = await sendWhatsAppForKind(
    "entregado",
    to,
    testTemplate ? [] : [envio.destinatario.split(" ")[0] || envio.destinatario],
  );

  if (!result.ok && !result.skipped) {
    console.error("[whatsapp:entregado]", envio.codigo, result.error);
  }

  return result;
}

export async function notifyEnvioFallido(envioId: string, motivo?: string) {
  if (!isWhatsAppConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForNotify(envioId);
  if (!envio?.telefono) return { skipped: true as const, reason: "Sin teléfono" };

  const to = normalizeWhatsAppPhone(envio.telefono);
  if (!to) return { skipped: true as const, reason: "Teléfono inválido" };

  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  const result = await sendWhatsAppForKind(
    "fallido",
    to,
    testTemplate
      ? []
      : [envio.destinatario.split(" ")[0] || envio.destinatario, (motivo?.trim() || "No se pudo entregar").slice(0, 200)],
  );

  if (!result.ok && !result.skipped) {
    console.error("[whatsapp:fallido]", envio.codigo, result.error);
  }

  return result;
}

export function notifyEnvioEnCaminoAsync(envioId: string) {
  void notifyEnvioEnCamino(envioId);
}

export function notifyEnvioEntregadoAsync(envioId: string) {
  void notifyEnvioEntregado(envioId);
}

export function notifyEnvioFallidoAsync(envioId: string, motivo?: string) {
  void notifyEnvioFallido(envioId, motivo);
}
