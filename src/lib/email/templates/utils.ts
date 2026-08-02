import { AR_TZ } from "@/lib/timezone-ar";

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatDateTimeAR(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDateShortAR(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Ej: 23 jul 2026 · 18:45 */
export function formatDateCompactAR(date: Date) {
  const day = new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${day} · ${time}`;
}

export function formatVentana(desde: Date | null, hasta: Date | null) {
  if (!desde && !hasta) return null;

  const timeFmt = new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const dayShort = new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (desde && hasta) {
    const sameDay =
      dayShort.format(desde) === dayShort.format(hasta);
    if (sameDay) {
      return `${dayShort.format(desde)}, de ${timeFmt.format(desde)} a ${timeFmt.format(hasta)}`;
    }
    return `${dayShort.format(desde)}, de ${timeFmt.format(desde)} a ${dayShort.format(hasta)}, ${timeFmt.format(hasta)}`;
  }

  if (desde) return `${dayShort.format(desde)}, desde ${timeFmt.format(desde)}`;
  return `${dayShort.format(hasta!)}, hasta ${timeFmt.format(hasta!)}`;
}
