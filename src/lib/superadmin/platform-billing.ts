/**
 * Facturación plataforma TUKIT → logística.
 * Precio por logística (Logistica.precioPorEntrega). Default $40.
 * Snapshot en cada liquidación/ítem — no recalcular histórico.
 */

import {
  parseDateKeyAsArEndExclusive,
  parseDateKeyAsArStart,
} from "@/lib/timezone-ar";

/** Default al crear logística o si falta precio. */
export const TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS = 40;

/** @deprecated usar TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS */
export const TUKIT_PRECIO_POR_ENTREGA_ARS = TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS;

export const PLATFORM_LIQUIDACION_DISPONIBLE = true;

export type PlatformEstado = "BORRADOR" | "EMITIDA" | "PAGADA" | "ANULADA";

export const PLATFORM_ESTADOS_VIGENTES: PlatformEstado[] = [
  "BORRADOR",
  "EMITIDA",
  "PAGADA",
];

export function platformBillingKey(envioId: string): string {
  return `platform:${envioId}`;
}

/** Pesos enteros o con centavos → centavos enteros (evita float). */
export function pesosToCentavos(pesos: number): number {
  if (!Number.isFinite(pesos) || pesos < 0) {
    throw new Error("precio inválido");
  }
  return Math.round(pesos * 100);
}

export function centavosToDecimalString(centavos: number): string {
  if (!Number.isInteger(centavos)) {
    throw new Error("centavos deben ser enteros");
  }
  const sign = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

export function importeCentavos(
  cantidadEnvios: number,
  precioUnitarioPesos: number,
): number {
  if (!Number.isInteger(cantidadEnvios) || cantidadEnvios < 0) {
    throw new Error("cantidadEnvios inválida");
  }
  return cantidadEnvios * pesosToCentavos(precioUnitarioPesos);
}

export function importePendienteArs(
  entregadosSinLiquidar: number,
  precioUnitarioPesos: number = TUKIT_PRECIO_POR_ENTREGA_DEFAULT_ARS,
): number {
  return importeCentavos(entregadosSinLiquidar, precioUnitarioPesos) / 100;
}

export function normalizePrecioPorEntrega(
  raw: unknown,
): number | { error: string } {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    return { error: "Precio inválido" };
  }
  const rounded = Math.round(n * 100) / 100;
  if (rounded > 1_000_000) return { error: "Precio demasiado alto" };
  return rounded;
}

const TRANSICIONES: Record<PlatformEstado, PlatformEstado[]> = {
  BORRADOR: ["EMITIDA", "ANULADA"],
  EMITIDA: ["PAGADA", "ANULADA"],
  PAGADA: [],
  ANULADA: [],
};

export function canTransitionPlatform(
  from: PlatformEstado,
  to: PlatformEstado,
): boolean {
  return TRANSICIONES[from]?.includes(to) ?? false;
}

export function assertTransitionPlatform(
  from: PlatformEstado,
  to: PlatformEstado,
): void {
  if (!canTransitionPlatform(from, to)) {
    throw new Error(`Transición no permitida: ${from} → ${to}`);
  }
}

export function firstEntregadoByEnvio<
  T extends { envioId: string; estado: string; createdAt: Date; id?: string },
>(eventos: T[]): Map<string, T> {
  const map = new Map<string, T>();
  const sorted = [...eventos]
    .filter((e) => e.estado === "ENTREGADO")
    .sort((a, b) => {
      const t = a.createdAt.getTime() - b.createdAt.getTime();
      if (t !== 0) return t;
      return String(a.id ?? "").localeCompare(String(b.id ?? ""));
    });
  for (const e of sorted) {
    if (!map.has(e.envioId)) map.set(e.envioId, e);
  }
  return map;
}

export function filterElegiblesEnPeriodo<
  T extends { envioId: string; entregadoAt: Date; logisticaId: string },
>(
  firstEntregas: T[],
  opts: {
    logisticaId: string;
    periodoDesde: Date;
    periodoHastaExclusive: Date;
    envioIdsConBillingActivo: Set<string>;
  },
): T[] {
  return firstEntregas.filter((row) => {
    if (row.logisticaId !== opts.logisticaId) return false;
    if (opts.envioIdsConBillingActivo.has(row.envioId)) return false;
    const t = row.entregadoAt.getTime();
    return (
      t >= opts.periodoDesde.getTime() &&
      t < opts.periodoHastaExclusive.getTime()
    );
  });
}

export function computePlatformTotals(
  cantidadEnvios: number,
  precioUnitarioPesos: number,
): {
  cantidadEnvios: number;
  precioUnitarioString: string;
  importeTotalString: string;
  precioUnitarioNumber: number;
  importeTotalNumber: number;
} {
  const unitCentavos = pesosToCentavos(precioUnitarioPesos);
  const totalCentavos = importeCentavos(cantidadEnvios, precioUnitarioPesos);
  return {
    cantidadEnvios,
    precioUnitarioString: centavosToDecimalString(unitCentavos),
    importeTotalString: centavosToDecimalString(totalCentavos),
    precioUnitarioNumber: unitCentavos / 100,
    importeTotalNumber: totalCentavos / 100,
  };
}

export function resolvePeriodoAr(
  desdeKey: string,
  hastaKey: string,
): {
  periodoDesde: Date;
  periodoHasta: Date;
  periodoHastaExclusive: Date;
} | { error: string } {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(desdeKey) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(hastaKey)
  ) {
    return { error: "Fechas inválidas (usar YYYY-MM-DD)" };
  }
  const periodoDesde = parseDateKeyAsArStart(desdeKey);
  const periodoHasta = parseDateKeyAsArStart(hastaKey);
  const periodoHastaExclusive = parseDateKeyAsArEndExclusive(hastaKey);
  if (periodoDesde.getTime() > periodoHasta.getTime()) {
    return { error: "La fecha desde no puede ser posterior a hasta" };
  }
  return { periodoDesde, periodoHasta, periodoHastaExclusive };
}
