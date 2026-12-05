/**
 * Horarios de entrega en planillas importadas. Puro (sin prisma) → testeable.
 *
 * - "14:00", "9:30", "14.00", "14", "14hs", "2:00 PM" → esa hora (AR) del día de carga.
 * - "2026-12-05T14:00", "2026-12-05 14:00", "05/12/2026 14:00" → fecha y hora AR.
 */
import { AR_OFFSET, dateKeyAr, parseDatetimeLocalAsAr } from "@/lib/timezone-ar";

export type VentanaImport =
  | { ok: true; desde: Date | null; hasta: Date | null }
  | { ok: false; motivo: string };

function horaAr(dayKey: string, h: number, m: number): Date | undefined {
  if (h > 23 || m > 59) return undefined;
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  const d = new Date(`${dayKey}T${hh}:${mm}:00${AR_OFFSET}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Solo hora: "14:00", "9.30", "14 hs", "2:00 PM", "14:00:00". */
function soloHora(value: string, dayKey: string): Date | undefined | null {
  const ampm = value.match(
    /^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*([ap])\.?\s*m\.?$/i,
  );
  if (ampm) {
    let h = Number(ampm[1]);
    const m = Number(ampm[2] ?? "0");
    if (h < 1 || h > 12) return undefined;
    const pm = ampm[3]!.toLowerCase() === "p";
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
    return horaAr(dayKey, h, m);
  }
  const hm = value.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(?:hs?\.?)?$/i);
  if (hm) return horaAr(dayKey, Number(hm[1]), Number(hm[2]));
  // "14", "14hs", "14 h."
  const h = value.match(/^(\d{1,2})\s*(?:hs?\.?)?$/i);
  if (h) return horaAr(dayKey, Number(h[1]), 0);
  // No es "solo hora": que lo intente el parser de fecha completa.
  return null;
}

/** "05/12/2026 14:00" (día/mes, como se escribe en AR). */
function fechaAr(value: string): Date | undefined | null {
  const m = value.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T]+(\d{1,2})[:.](\d{2})(?::\d{2})?$/,
  );
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  const key = `${y}-${mo!.padStart(2, "0")}-${d!.padStart(2, "0")}`;
  return horaAr(key, Number(h), Number(mi));
}

/**
 * Un valor de la columna desde/hasta. `null` = vacío; `undefined` = no se
 * entendió.
 */
export function parseHorarioImport(
  raw: string | null | undefined,
  now = new Date(),
): Date | null | undefined {
  const value = raw?.trim();
  if (!value) return null;

  const hora = soloHora(value, dateKeyAr(now));
  if (hora !== null) return hora;

  const ar = fechaAr(value);
  if (ar !== null) return ar;

  // ISO con "T" o con espacio entre fecha y hora.
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}/.test(value)) {
    return parseDatetimeLocalAsAr(value.replace(" ", "T"));
  }
  // Otros formatos con fecha completa que ya se aceptaban (año de 4 cifras).
  if (/\d{4}/.test(value)) return parseDatetimeLocalAsAr(value);
  return undefined;
}

/** Desde/hasta de una fila, con los mensajes que ve quien importa. */
export function parseVentanaImport(
  row: { ventana_desde?: string | null; ventana_hasta?: string | null },
  now = new Date(),
): VentanaImport {
  const desde = parseHorarioImport(row.ventana_desde, now);
  if (desde === undefined) {
    return {
      ok: false,
      motivo: `horario "desde" no reconocido (${row.ventana_desde?.trim()}). Usá HH:MM, ej. 14:00`,
    };
  }
  const hasta = parseHorarioImport(row.ventana_hasta, now);
  if (hasta === undefined) {
    return {
      ok: false,
      motivo: `horario "hasta" no reconocido (${row.ventana_hasta?.trim()}). Usá HH:MM, ej. 18:00`,
    };
  }
  if (desde && hasta && hasta.getTime() <= desde.getTime()) {
    return {
      ok: false,
      motivo: `el horario "hasta" tiene que ser después de "desde"`,
    };
  }
  return { ok: true, desde, hasta };
}
