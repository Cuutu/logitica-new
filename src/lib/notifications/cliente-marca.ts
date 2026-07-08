import { prisma } from "@/lib/prisma";
import { getAppBaseUrl, buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { isEmailConfigured } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import {
  clienteMarcaEnvioCreadoEmail,
  clienteMarcaEnvioEnCaminoEmail,
  clienteMarcaEnvioEntregadoEmail,
  clienteMarcaEnvioFallidoEmail,
} from "@/lib/email/templates/cliente-marca";
import type { EstadoEnvio } from "@/generated/prisma/client";

export type ClienteMarcaEvento =
  | "creado"
  | "en_camino"
  | "entregado"
  | "fallido";

async function marcaRecipients(clienteId: string) {
  const cliente = await prisma.cliente.findUnique({
    where: { id: clienteId },
    select: {
      email: true,
      portalUsers: {
        where: { activo: true },
        select: { email: true },
      },
    },
  });

  if (!cliente) return [];

  const emails = new Set<string>();
  if (cliente.email?.trim()) emails.add(cliente.email.trim().toLowerCase());
  for (const u of cliente.portalUsers) {
    if (u.email?.trim()) emails.add(u.email.trim().toLowerCase());
  }
  return [...emails];
}

async function loadMarcaContext(envioId: string) {
  return prisma.envio.findUnique({
    where: { id: envioId },
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      direccion: true,
      estado: true,
      clienteId: true,
      cliente: { select: { nombre: true } },
    },
  });
}

export async function notifyClienteMarca(
  envioId: string,
  evento: ClienteMarcaEvento,
  motivo?: string,
) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadMarcaContext(envioId);
  if (!envio) return { skipped: true as const, reason: "Envío no encontrado" };

  const recipients = await marcaRecipients(envio.clienteId);
  if (recipients.length === 0) {
    return { skipped: true as const, reason: "Sin emails de marca" };
  }

  const portalUrl = `${getAppBaseUrl()}/cliente/envios/${envio.id}`;
  const base = {
    clienteNombre: envio.cliente.nombre,
    destinatario: envio.destinatario,
    codigo: envio.codigo,
    direccion: envio.direccion,
    estado: envio.estado as EstadoEnvio,
    portalUrl,
    trackingUrl: buildTrackingUrl(envio.codigo),
    motivo,
  };

  const content =
    evento === "creado"
      ? clienteMarcaEnvioCreadoEmail(base)
      : evento === "en_camino"
        ? clienteMarcaEnvioEnCaminoEmail(base)
        : evento === "entregado"
          ? clienteMarcaEnvioEntregadoEmail(base)
          : clienteMarcaEnvioFallidoEmail(base);

  const results = await Promise.all(
    recipients.map((to) => sendEmail({ to, ...content })),
  );

  const sent = results.filter((r) => r.sent).length;
  if (sent === 0) {
    const firstFail = results.find((r): r is { sent: false; error: string } => !r.sent);
    console.error("[email:marca]", envio.codigo, evento, firstFail?.error);
  }

  return { sent, total: recipients.length };
}

export function notifyClienteMarcaAsync(
  envioId: string,
  evento: ClienteMarcaEvento,
  motivo?: string,
) {
  void notifyClienteMarca(envioId, evento, motivo);
}
