/**
 * Planificar para hoy o mañana (lógica pura, usable en client y server).
 * El día elegido viaja en la URL como `?dia=manana` (sin parámetro = hoy).
 * Las fechas son días calendario de Argentina, no UTC.
 */
import { dateKeyAr } from "@/lib/timezone-ar";
import {
  etiquetaDiaCorta,
  fechaKeyParaDia,
  isDiaReprogramacion,
  type DiaReprogramacion,
} from "@/lib/asignacion/reprogramar";

export type DiaPlan = DiaReprogramacion;

export const DIA_PARAM = "dia";

export const isDiaPlan = isDiaReprogramacion;

/** `?dia=manana` (o "mañana") → mañana; cualquier otra cosa → hoy. */
export function parseDiaPlan(
  raw: string | string[] | null | undefined,
): DiaPlan {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const norm = (v ?? "").trim().toLowerCase();
  return norm === "manana" || norm === "mañana" ? "manana" : "hoy";
}

/** YYYY-MM-DD (AR) del día elegido. */
export function fechaKeyDePlan(dia: DiaPlan, now = new Date()): string {
  return fechaKeyParaDia(dia, now);
}

/** Si la fecha cae hoy o mañana (AR) devuelve el día; si no, null. */
export function diaPlanDeFecha(fecha: Date, now = new Date()): DiaPlan | null {
  const key = dateKeyAr(fecha);
  if (key === fechaKeyParaDia("hoy", now)) return "hoy";
  if (key === fechaKeyParaDia("manana", now)) return "manana";
  return null;
}

/** "Hoy" / "Mañana (vie 5/12)" — para títulos y selectores. */
export function diaPlanEtiqueta(dia: DiaPlan, now = new Date()): string {
  if (dia === "hoy") return "Hoy";
  return `Mañana (${etiquetaDiaCorta(fechaKeyParaDia("manana", now))})`;
}

/** "hoy" / "mañana (vie 5/12)" — para usar dentro de una frase. */
export function diaPlanFrase(dia: DiaPlan, now = new Date()): string {
  if (dia === "hoy") return "hoy";
  return `mañana (${etiquetaDiaCorta(fechaKeyParaDia("manana", now))})`;
}

/** Path con `?dia=manana` cuando corresponde (hoy no ensucia la URL). */
export function hrefConDia(
  path: string,
  dia: DiaPlan,
  extra: Record<string, string | null | undefined> = {},
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) {
    if (v) params.set(k, v);
  }
  if (dia === "manana") params.set(DIA_PARAM, "manana");
  else params.delete(DIA_PARAM);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/** La fecha (día AR) es posterior a hoy. */
export function esFechaFutura(fecha: Date, now = new Date()): boolean {
  return dateKeyAr(fecha) > dateKeyAr(now);
}

/**
 * Las alertas de "rutas atrasadas" nunca deben marcar rutas de días futuros
 * (p. ej. la ruta de mañana ya planificada).
 */
export function sinRutasFuturas<T extends { fecha: Date }>(
  rutas: T[],
  now = new Date(),
): T[] {
  return rutas.filter((r) => !esFechaFutura(r.fecha, now));
}
