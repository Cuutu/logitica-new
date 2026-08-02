/** Argentina continental — sin DST (UTC−3 todo el año). */
export const AR_TZ = "America/Argentina/Buenos_Aires";
export const AR_OFFSET = "-03:00";

/** Interpreta `datetime-local` (YYYY-MM-DDTHH:mm) como hora argentina → Date UTC. */
export function parseDatetimeLocalAsAr(
  value?: string | null,
): Date | undefined {
  if (!value?.trim()) return undefined;
  const m = value
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? undefined : fallback;
  }
  const sec = m[6] ?? "00";
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${sec}${AR_OFFSET}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Fecha calendario YYYY-MM-DD en zona AR. */
export function dateKeyAr(d = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: AR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Suma días a una key YYYY-MM-DD (calendario, sin TZ drift). */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Interpreta YYYY-MM-DD como día calendario AR → inicio del día. */
export function parseDateKeyAsArStart(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00${AR_OFFSET}`);
}

/** Fin exclusivo del día siguiente (rangos Prisma `lt`). */
export function parseDateKeyAsArEndExclusive(dateKey: string): Date {
  return parseDateKeyAsArStart(addDaysToDateKey(dateKey, 1));
}

/** Rango de un día calendario AR: `[gte, lt)`. */
export function dayRangeAr(dateKey?: string): { gte: Date; lt: Date } {
  const key = dateKey ?? dateKeyAr();
  return {
    gte: parseDateKeyAsArStart(key),
    lt: parseDateKeyAsArEndExclusive(key),
  };
}

/** “Hoy” en Argentina. */
export function todayRangeAr(now = new Date()): { gte: Date; lt: Date } {
  return dayRangeAr(dateKeyAr(now));
}

/** Inicio del día de hoy en AR. */
export function startOfTodayAr(now = new Date()): Date {
  return todayRangeAr(now).gte;
}

/** Mediodía de hoy en AR (guardar `fecha` de ruta sin drift TZ). */
export function noonTodayAr(now = new Date()): Date {
  const key = dateKeyAr(now);
  return new Date(`${key}T12:00:00${AR_OFFSET}`);
}

/** Valor para input `datetime-local` desde Date, en hora AR. */
export function toDatetimeLocalAr(d: Date | null | undefined): string {
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: AR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function formatTimeAr(
  d: Date,
  opts?: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...opts,
  }).format(d);
}

export function formatDateTimeAr(
  d: Date,
  opts?: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...opts,
  }).format(d);
}

/** Fecha calendario en AR (sin hora). */
export function formatDateAr(
  d: Date,
  opts?: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(d);
}

/** Etiqueta corta para chofer: "Hasta 19:00" / "14:00 – 19:00". */
export function formatVentanaChofer(
  desde: Date | null | undefined,
  hasta: Date | null | undefined,
): string | null {
  if (!desde && !hasta) return null;
  if (desde && hasta) {
    return `${formatTimeAr(desde)} – ${formatTimeAr(hasta)}`;
  }
  if (hasta) return `Hasta ${formatTimeAr(hasta)}`;
  return `Desde ${formatTimeAr(desde!)}`;
}

/** Formato amigable: "mar 14 jul · 19:00" */
export function formatDatetimeLocalDisplay(value: string): string {
  const d = parseDatetimeLocalAsAr(value);
  if (!d) return "";
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export type VentanaUrgencia = "ok" | "pronto" | "vencida";

/** Urgencia respecto a ventanaHasta (minutos antes del límite = pronto). */
export function ventanaUrgencia(
  hasta: Date | null | undefined,
  now = new Date(),
  prontoMinutos = 15,
): VentanaUrgencia | null {
  if (!hasta) return null;
  const ms = hasta.getTime() - now.getTime();
  if (ms < 0) return "vencida";
  if (ms <= prontoMinutos * 60_000) return "pronto";
  return "ok";
}

/** Texto corto editable: "14/07 19:00" */
export function formatVentanaText(value: string): string {
  const d = parseDatetimeLocalAsAr(value);
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("day")}/${get("month")} ${hour}:${get("minute")}`;
}

/**
 * Parseo rápido escrito (hora AR).
 * Ej: "19:00", "hoy 19", "mañana 18:30", "14/07 19:00", "14/7/2026 19:00"
 */
export function parseVentanaText(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return null;

  // Ya ISO
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
    return parseDatetimeLocalAsAr(s) ? s.slice(0, 16) : null;
  }

  const timeMatch = s.match(/(\d{1,2})(?::(\d{2}))?\s*(?:hs?)?$/);
  if (!timeMatch) return null;
  const hour = Number(timeMatch[1]);
  const minute = timeMatch[2] != null ? Number(timeMatch[2]) : 0;
  if (hour > 23 || minute > 59) return null;

  const timePart = s.slice(0, timeMatch.index).trim();
  let dateKey = dateKeyAr();

  if (!timePart || timePart === "hoy") {
    dateKey = dateKeyAr();
  } else if (
    timePart === "mañana" ||
    timePart === "manana" ||
    timePart === "mañ" ||
    timePart === "man"
  ) {
    dateKey = addDaysToDateKey(dateKeyAr(), 1);
  } else {
    const dm = timePart.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
    if (!dm) return null;
    const day = Number(dm[1]);
    const month = Number(dm[2]);
    let year = dm[3] ? Number(dm[3]) : Number(dateKeyAr().slice(0, 4));
    if (year < 100) year += 2000;
    if (day < 1 || day > 31 || month < 1 || month > 12) return null;
    dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  const local = `${dateKey}T${hh}:${mm}`;
  return parseDatetimeLocalAsAr(local) ? local : null;
}
