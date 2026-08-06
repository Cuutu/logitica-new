/** Helpers puros de saldo de liquidación chofer (seguros para client). */

export type LiquidacionGastoExtra = {
  titulo: string;
  /** Puede ser negativo (ajuste a favor de la logística). */
  monto: number;
};

export type SaldoDireccion =
  | "PAGAR_CHOFER"
  | "DEVOLVER_LOGISTICA"
  | "COMPENSADA";

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function resolveSaldoDireccion(saldo: number): SaldoDireccion {
  if (saldo > 0) return "PAGAR_CHOFER";
  if (saldo < 0) return "DEVOLVER_LOGISTICA";
  return "COMPENSADA";
}

export function saldoDireccionLabel(dir: SaldoDireccion, absImporte: number) {
  const money = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(absImporte);
  if (dir === "PAGAR_CHOFER") {
    return `La logística debe pagar ${money} al chofer`;
  }
  if (dir === "DEVOLVER_LOGISTICA") {
    return `El chofer debe devolver ${money} a la logística`;
  }
  return "No hay saldo pendiente entre las partes";
}

/**
 * Ajustes: monto ≠ 0 (positivo o negativo). Título obligatorio.
 */
export function normalizeGastosExtras(
  raw: unknown,
): LiquidacionGastoExtra[] | { error: string } {
  if (raw == null) return [];
  if (!Array.isArray(raw)) return { error: "Gastos extras inválidos" };

  const out: LiquidacionGastoExtra[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { error: "Gasto extra inválido" };
    }
    const titulo = String(
      (item as { titulo?: unknown }).titulo ?? "",
    ).trim();
    const monto = Number((item as { monto?: unknown }).monto);
    if (!titulo) return { error: "Cada ajuste necesita un título / motivo" };
    if (!Number.isFinite(monto) || monto === 0) {
      return { error: "Cada ajuste necesita un monto distinto de 0" };
    }
    out.push({ titulo, monto: round2(monto) });
  }
  return out;
}

export function parseGastosExtrasJson(
  value: unknown,
): LiquidacionGastoExtra[] {
  const parsed = normalizeGastosExtras(value);
  return Array.isArray(parsed) ? parsed : [];
}
