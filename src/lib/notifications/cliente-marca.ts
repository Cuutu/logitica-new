import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/etiquetas/app-url";
import { isEmailConfigured } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import { clienteMarcaEnvioFallidoEmail } from "@/lib/email/templates/cliente-marca";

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

function eventAt(
  eventos: { estado: string; createdAt: Date }[],
  estado: string,
) {
  return eventos.find((e) => e.estado === estado)?.createdAt ?? null;
}

async function loadMarcaFallidoContext(envioId: string) {
  return prisma.envio.findUnique({
    where: { id: envioId },
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      direccion: true,
      clienteId: true,
      updatedAt: true,
      cliente: { select: { nombre: true } },
      ruta: {
        select: {
          chofer: {
            select: {
              user: { select: { nombre: true } },
            },
          },
        },
      },
      eventos: {
        orderBy: { createdAt: "asc" },
        select: { estado: true, createdAt: true },
      },
    },
  });
}

/** Solo alerta inmediata ante entrega fallida. */
export async function notifyClienteMarcaFallido(envioId: string, motivo?: string) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadMarcaFallidoContext(envioId);
  if (!envio) return { skipped: true as const, reason: "Envío no encontrado" };

  const recipients = await marcaRecipients(envio.clienteId);
  if (recipients.length === 0) {
    return { skipped: true as const, reason: "Sin emails de marca" };
  }

  const portalUrl = `${getAppBaseUrl()}/cliente/envios/${envio.id}`;
  const motivoTrimmed = motivo?.trim();

  const content = clienteMarcaEnvioFallidoEmail({
    clienteNombre: envio.cliente.nombre,
    destinatario: envio.destinatario,
    codigo: envio.codigo,
    direccion: envio.direccion,
    portalUrl,
    motivo: motivoTrimmed,
    intentoAt: eventAt(envio.eventos, "FALLIDO") ?? envio.updatedAt,
    choferNombre: envio.ruta?.chofer.user.nombre ?? null,
  });

  const results = await Promise.all(
    recipients.map((to) => sendEmail({ to, ...content })),
  );

  const sent = results.filter((r) => r.sent).length;
  if (sent === 0) {
    const firstFail = results.find((r): r is { sent: false; error: string } => !r.sent);
    console.error("[email:marca:fallido]", envio.codigo, firstFail?.error);
  }

  return { sent, total: recipients.length };
}

export function notifyClienteMarcaFallidoAsync(envioId: string, motivo?: string) {
  void notifyClienteMarcaFallido(envioId, motivo);
}
