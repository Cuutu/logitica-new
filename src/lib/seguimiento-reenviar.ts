import { prisma } from "@/lib/prisma";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { isEmailConfigured } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import {
  envioRecibidoEmail,
  type EnvioEmailContext,
} from "@/lib/email/templates";
import { isWhatsAppConfigured } from "@/lib/whatsapp/config";
import { sendWhatsAppForKind } from "@/lib/whatsapp/client";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { buildTiendaPublica } from "@/lib/seguimiento-tienda";

const ACTIVE: EstadoEnvio[] = [
  "PENDIENTE",
  "ASIGNADO",
  "EN_CAMINO",
  "REPROGRAMADO",
];

const MAX_SEND = 3;

type EnvioHit = {
  id: string;
  codigo: string;
  destinatario: string;
  email: string | null;
  telefono: string | null;
  direccion: string;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  notasEntrega: string | null;
  createdAt: Date;
  updatedAt: Date;
  tipoOrigen: "CLIENTE" | "PARTICULAR";
  cliente: { nombre: string; systemKey: string | null };
};

function firstName(nombre: string) {
  return nombre.split(" ")[0] || nombre;
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function phoneMatches(stored: string | null, needleDigits: string): boolean {
  if (!stored) return false;
  const storedDigits = digitsOnly(stored);
  if (storedDigits.length < 6 || needleDigits.length < 6) return false;

  const a = normalizeWhatsAppPhone(stored);
  const b = normalizeWhatsAppPhone(needleDigits);
  if (a && b && a === b) return true;

  const last8Stored = storedDigits.slice(-8);
  const last8Needle = needleDigits.slice(-8);
  return last8Stored.length >= 6 && last8Stored === last8Needle;
}

async function findByEmail(email: string): Promise<EnvioHit[]> {
  return prisma.envio.findMany({
    where: {
      email: { equals: email, mode: "insensitive" },
      estado: { in: ACTIVE },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_SEND,
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      email: true,
      telefono: true,
      direccion: true,
      ventanaDesde: true,
      ventanaHasta: true,
      notasEntrega: true,
      createdAt: true,
      updatedAt: true,
      tipoOrigen: true,
      cliente: { select: { nombre: true, systemKey: true } },
    },
  });
}

async function findByTelefono(telefonoRaw: string): Promise<EnvioHit[]> {
  const needle = digitsOnly(telefonoRaw);
  if (needle.length < 6) return [];

  const last8 = needle.slice(-8);
  const candidates = await prisma.envio.findMany({
    where: {
      estado: { in: ACTIVE },
      telefono: { contains: last8 },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      email: true,
      telefono: true,
      direccion: true,
      ventanaDesde: true,
      ventanaHasta: true,
      notasEntrega: true,
      createdAt: true,
      updatedAt: true,
      tipoOrigen: true,
      cliente: { select: { nombre: true, systemKey: true } },
    },
  });

  return candidates
    .filter((e) => phoneMatches(e.telefono, needle))
    .slice(0, MAX_SEND);
}

function toEmailCtx(envio: EnvioHit): EnvioEmailContext {
  return {
    nombre: firstName(envio.destinatario),
    codigo: envio.codigo,
    direccion: envio.direccion,
    trackingUrl: buildTrackingUrl(envio.codigo),
    tiendaNombre: buildTiendaPublica(envio.cliente, envio.tipoOrigen)?.nombre ?? null,
    ventanaDesde: envio.ventanaDesde,
    ventanaHasta: envio.ventanaHasta,
    notasEntrega: envio.notasEntrega,
    createdAt: envio.createdAt,
    enviadoAt: envio.updatedAt,
  };
}

async function sendEmailLink(envio: EnvioHit, to: string) {
  if (!isEmailConfigured()) return { sent: false as const, skipped: true };
  const content = envioRecibidoEmail(toEmailCtx(envio));
  return sendEmail({ to, ...content });
}

async function sendWhatsAppLink(envio: EnvioHit, to: string) {
  if (!isWhatsAppConfigured()) {
    return { ok: false as const, skipped: true as const, error: "WhatsApp no configurado" };
  }
  const testTemplate = process.env.WHATSAPP_TEST_TEMPLATE?.trim();
  return sendWhatsAppForKind(
    "seguimiento",
    to,
    testTemplate
      ? []
      : [firstName(envio.destinatario), buildTrackingUrl(envio.codigo)],
  );
}

/**
 * Reenvía links de seguimiento. Nunca revela si el contacto existe.
 * Canal: email y/o whatsapp según datos del envío + lo pedido.
 */
export async function reenviarSeguimientoLinks(input: {
  email?: string;
  telefono?: string;
}): Promise<{ ok: true }> {
  const email = input.email?.trim().toLowerCase() || "";
  const telefono = input.telefono?.trim() || "";

  let hits: EnvioHit[] = [];
  if (email) hits = await findByEmail(email);
  else if (telefono) hits = await findByTelefono(telefono);

  for (const envio of hits) {
    if (email) {
      const result = await sendEmailLink(envio, email);
      if (!result.sent && !("skipped" in result && result.skipped)) {
        console.error("[seguimiento:reenviar:email]", envio.codigo, result);
      }
    }

    if (telefono) {
      const to = normalizeWhatsAppPhone(telefono);
      if (to) {
        const result = await sendWhatsAppLink(envio, to);
        if (!result.ok && !result.skipped) {
          console.error(
            "[seguimiento:reenviar:wa]",
            envio.codigo,
            result.error,
          );
        }
      }
    }
  }

  return { ok: true };
}
