import type { ReceptorTipo } from "@/generated/prisma/client";
import { parseDni } from "@/lib/envio/dni";

/** Quién recibió el paquete (mismo orden que los chips del formulario). */
export const RECEPTOR_TIPOS = [
  "TITULAR",
  "FAMILIAR",
  "PORTERO",
  "VECINO",
  "OTRO",
] as const satisfies readonly ReceptorTipo[];

export type ReceptorTipoValue = (typeof RECEPTOR_TIPOS)[number];

export const RECEPTOR_TIPO_LABELS: Record<ReceptorTipoValue, string> = {
  TITULAR: "Titular",
  FAMILIAR: "Familiar",
  PORTERO: "Portero o encargado",
  VECINO: "Vecino",
  OTRO: "Otro",
};

export const RECEPTOR_NOMBRE_MAX = 80;

export function isReceptorTipo(value: unknown): value is ReceptorTipoValue {
  return (
    typeof value === "string" &&
    (RECEPTOR_TIPOS as readonly string[]).includes(value)
  );
}

export type ReceptorEntrega = {
  receptorTipo: ReceptorTipoValue;
  /** null cuando recibió el titular. */
  receptorNombre: string | null;
  /** DNI normalizado (solo dígitos). No se persiste completo. */
  dni: string;
  dniLast4: string;
};

/**
 * Valida "¿Quién recibió?" + el documento de esa persona.
 * - Sin receptorTipo se asume TITULAR (entregas guardadas offline antes del cambio).
 * - Si no es el titular, el nombre es obligatorio.
 * - El DNI siempre es obligatorio (7 u 8 dígitos).
 */
export function parseReceptorEntrega(input: {
  receptorTipo?: string | null;
  receptorNombre?: string | null;
  dni?: string | null;
}): { ok: true; value: ReceptorEntrega } | { ok: false; error: string } {
  const tipo = (input.receptorTipo ?? "").trim().toUpperCase() || "TITULAR";
  if (!isReceptorTipo(tipo)) {
    return { ok: false, error: "Elegí quién recibió el paquete" };
  }

  let receptorNombre: string | null = null;
  if (tipo !== "TITULAR") {
    const nombre = (input.receptorNombre ?? "").replace(/\s+/g, " ").trim();
    if (nombre.length < 2) {
      return { ok: false, error: "Escribí el nombre de quien recibió" };
    }
    if (nombre.length > RECEPTOR_NOMBRE_MAX) {
      return {
        ok: false,
        error: `El nombre no puede superar ${RECEPTOR_NOMBRE_MAX} caracteres`,
      };
    }
    receptorNombre = nombre;
  }

  if (!(input.dni ?? "").trim()) {
    return { ok: false, error: "Falta el DNI de quien recibió" };
  }
  const dni = parseDni(input.dni ?? "");
  if (!dni.ok) return { ok: false, error: dni.error };

  return {
    ok: true,
    value: {
      receptorTipo: tipo,
      receptorNombre,
      dni: dni.dni,
      dniLast4: dni.last4,
    },
  };
}
