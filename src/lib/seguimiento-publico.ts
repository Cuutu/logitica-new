import type { EstadoEnvio } from "@/generated/prisma/client";
import { MOTIVOS_FALLIDO } from "@/lib/constants";
import { SEGUIMIENTO_STATUS_COPY } from "@/lib/seguimiento-copy";
import type { SeguimientoEventoPublico } from "@/lib/seguimiento-types";

/**
 * Reglas de qué ve el destinatario en el seguimiento público.
 * Nada de notas internas ("Asignado a {chofer}", "Actualizado por operador", texto libre).
 */

/** Estados en los que el envío ya no cambia: no hay "en vivo" ni polling. */
export const ESTADOS_FINALES_SEGUIMIENTO: readonly EstadoEnvio[] = [
  "ENTREGADO",
  "FALLIDO",
  "CANCELADO",
];

export function esEstadoFinalSeguimiento(estado: EstadoEnvio) {
  return ESTADOS_FINALES_SEGUIMIENTO.includes(estado);
}

/** Motivos que se pueden mostrar tal cual ("Otro" es texto libre del chofer: no). */
const MOTIVOS_PUBLICOS = MOTIVOS_FALLIDO.filter((m) => m !== "Otro");

/**
 * Motivo de un FALLIDO apto para el destinatario: solo si la nota empieza con
 * un motivo predefinido. El comentario extra del chofer ("Motivo. comentario") se descarta.
 */
export function motivoFallidoPublico(nota: string | null | undefined): string | null {
  const text = nota?.trim();
  if (!text) return null;
  const lower = text.toLocaleLowerCase("es");
  for (const motivo of MOTIVOS_PUBLICOS) {
    const m = motivo.toLocaleLowerCase("es");
    if (lower === m || lower.startsWith(`${m}.`)) return motivo;
  }
  return null;
}

type EventoInterno = {
  id: string;
  estado: EstadoEnvio;
  nota: string | null;
  createdAt: Date;
};

function tituloEvento(estado: EstadoEnvio, esPrimero: boolean) {
  // Un PENDIENTE que no es el primero es una desasignación/reprogramación: no "recibido" de nuevo.
  if (estado === "PENDIENTE" && !esPrimero) return "En preparación";
  return SEGUIMIENTO_STATUS_COPY[estado].label;
}

/**
 * Historial público, del más nuevo al más viejo.
 * - Títulos para el destinatario (no "No asignado").
 * - Sin notas internas: solo el motivo predefinido de un FALLIDO.
 * - Eventos repetidos seguidos del mismo estado se unifican (quedan sin nota, serían ruido).
 * - Si no hay evento inicial, agrega "Pedido recibido" con la fecha de alta.
 */
export function eventosPublicos(
  eventos: EventoInterno[],
  creadoAt?: Date | null,
): SeguimientoEventoPublico[] {
  const asc = [...eventos].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  const out: SeguimientoEventoPublico[] = [];
  if (creadoAt && asc[0]?.estado !== "PENDIENTE") {
    out.push({
      id: "recibido",
      estado: "PENDIENTE",
      titulo: SEGUIMIENTO_STATUS_COPY.PENDIENTE.label,
      detalle: null,
      createdAt: creadoAt.toISOString(),
    });
  }

  for (const ev of asc) {
    const prev = out[out.length - 1];
    if (prev && prev.estado === ev.estado) continue;
    out.push({
      id: ev.id,
      estado: ev.estado,
      titulo: tituloEvento(ev.estado, out.length === 0),
      detalle: ev.estado === "FALLIDO" ? motivoFallidoPublico(ev.nota) : null,
      createdAt: ev.createdAt.toISOString(),
    });
  }

  return out.reverse();
}

/** El dato real más reciente (nunca la hora de la consulta). */
export function ultimaActualizacion(
  fechas: Array<Date | null | undefined>,
  fallback: Date,
): Date {
  let max = fallback;
  for (const f of fechas) {
    if (f && f.getTime() > max.getTime()) max = f;
  }
  return max;
}
