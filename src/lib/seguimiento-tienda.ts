import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";

/**
 * Datos públicos de la tienda (Cliente) para el destinatario: seguimiento y emails.
 * Solo nombre, logo y el contacto que la tienda cargó como "contacto de la empresa".
 */
export type TiendaPublica = {
  nombre: string;
  logoUrl: string | null;
  telefono: string | null;
  email: string | null;
  /** Link wa.me si el teléfono parece un celular AR válido. */
  whatsappUrl: string | null;
  /** tel: con el número tal como lo cargó la tienda. */
  telUrl: string | null;
  mailtoUrl: string | null;
};

type ClienteTiendaInput = {
  nombre: string;
  logoUrl?: string | null;
  telefono?: string | null;
  email?: string | null;
  /** Clientes internos (ej. PARTICULARES) no son una tienda. */
  systemKey?: string | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * `null` si el envío no es de una tienda (envío particular o cliente interno).
 */
export function buildTiendaPublica(
  cliente: ClienteTiendaInput | null | undefined,
  tipoOrigen?: "CLIENTE" | "PARTICULAR" | null,
): TiendaPublica | null {
  if (!cliente) return null;
  if (tipoOrigen === "PARTICULAR" || cliente.systemKey) return null;
  const nombre = cliente.nombre?.trim();
  if (!nombre) return null;

  const telefono = cliente.telefono?.trim() || null;
  const emailRaw = cliente.email?.trim() || null;
  const email = emailRaw && EMAIL_RE.test(emailRaw) ? emailRaw : null;
  const wa = normalizeWhatsAppPhone(telefono);
  const telDigits = telefono?.replace(/[^\d+]/g, "") ?? "";

  const logo = cliente.logoUrl?.trim() || null;

  return {
    nombre,
    logoUrl: logo && /^https:\/\//i.test(logo) ? logo : null,
    telefono,
    email,
    whatsappUrl: wa ? `https://wa.me/${wa}` : null,
    telUrl: telDigits.replace(/\D/g, "").length >= 6 ? `tel:${telDigits}` : null,
    mailtoUrl: email ? `mailto:${email}` : null,
  };
}

/** Texto para FALLIDO: nombra a la tienda si hay. */
export function fallidoDetalleConTienda(tienda: Pick<TiendaPublica, "nombre"> | null) {
  return tienda
    ? `Hubo un problema en la entrega. ${tienda.nombre} te va a contactar para coordinar una nueva entrega.`
    : "Hubo un problema en la entrega. Te van a contactar para coordinar una nueva entrega.";
}
