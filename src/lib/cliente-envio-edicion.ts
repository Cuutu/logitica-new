import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";

/** Validación pura de la edición de un envío pendiente desde el portal. */

export type EdicionEnvioClienteInput = {
  id: string;
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  localidad?: string;
  notasEntrega?: string;
  /** datetime-local en hora AR (YYYY-MM-DDTHH:mm) o vacío. */
  ventanaDesde?: string;
  ventanaHasta?: string;
  /** Coordenadas de una sugerencia elegida en el autocompletado (si hubo). */
  lat?: number | null;
  lng?: number | null;
};

export type EdicionEnvioClienteData = {
  destinatario: string;
  telefono: string | null;
  email: string | null;
  direccion: string;
  localidad: string | null;
  notasEntrega: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  coords: { lat: number; lng: number } | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: string | undefined, max: number) {
  const v = value?.trim() ?? "";
  return v ? v.slice(0, max) : null;
}

function parseVentana(raw: string | undefined): Date | null | "invalida" {
  if (!raw?.trim()) return null;
  return parseDatetimeLocalAsAr(raw) ?? "invalida";
}

export function normalizarEdicionEnvioCliente(
  input: EdicionEnvioClienteInput,
): { ok: true; data: EdicionEnvioClienteData } | { ok: false; error: string } {
  const destinatario = clean(input.destinatario, 200);
  const direccion = clean(input.direccion, 300);
  if (!destinatario || !direccion) {
    return { ok: false, error: "Destinatario y dirección son obligatorios" };
  }

  const email = clean(input.email, 200);
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, error: "Email inválido" };
  }

  const desde = parseVentana(input.ventanaDesde);
  const hasta = parseVentana(input.ventanaHasta);
  if (desde === "invalida" || hasta === "invalida") {
    return { ok: false, error: "Ventana horaria inválida" };
  }
  if (desde && hasta && desde.getTime() > hasta.getTime()) {
    return { ok: false, error: "La ventana “desde” es posterior a “hasta”" };
  }

  const hasCoords =
    input.lat != null &&
    input.lng != null &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng);

  return {
    ok: true,
    data: {
      destinatario,
      telefono: clean(input.telefono, 60),
      email,
      direccion,
      localidad: clean(input.localidad, 120),
      notasEntrega: clean(input.notasEntrega, 1000),
      ventanaDesde: desde,
      ventanaHasta: hasta,
      coords: hasCoords ? { lat: input.lat!, lng: input.lng! } : null,
    },
  };
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

/** ¿Cambió dónde hay que entregar? (dirección o localidad). */
export function cambioUbicacion(
  antes: { direccion: string; localidad: string | null },
  despues: { direccion: string; localidad: string | null },
) {
  return (
    normalizeText(antes.direccion) !== normalizeText(despues.direccion) ||
    normalizeText(antes.localidad) !== normalizeText(despues.localidad)
  );
}

/** Texto a geocodificar: suma la localidad si no está ya en la dirección. */
export function textoGeocodificar(direccion: string, localidad: string | null) {
  const loc = localidad?.trim();
  if (!loc) return direccion.trim();
  if (normalizeText(direccion).includes(normalizeText(loc))) return direccion.trim();
  return `${direccion.trim()}, ${loc}`;
}
