import {
  ordenarParadasPendientes,
  type ParadaCola,
} from "@/lib/seguimiento-cola";

/** Cuántas paradas pendientes (las primeras de la cola) reciben el aviso "está cerca". */
export const AVISO_PROXIMO_PARADAS = 3;

export type ParadaAvisable = ParadaCola & {
  /** Ya se le avisó que está cerca (no se repite). */
  avisoProximoAt: Date | null;
};

export type AvisoProximo = {
  envioId: string;
  /** Entregas que el chofer hace antes de esta (0 = es la próxima). */
  enviosAntes: number;
};

/**
 * Decide a quién avisar "tu pedido está cerca" (lógica pura, sin DB).
 * Toma las primeras `n` paradas pendientes según el orden del chofer y devuelve
 * las que están EN_CAMINO y todavía no fueron avisadas.
 */
export function seleccionarAvisosProximos(
  paradas: ParadaAvisable[],
  n: number = AVISO_PROXIMO_PARADAS,
): AvisoProximo[] {
  if (n <= 0) return [];
  return ordenarParadasPendientes(paradas)
    .slice(0, n)
    .map((p, idx) => ({ parada: p, enviosAntes: idx }))
    .filter(
      ({ parada }) => parada.estado === "EN_CAMINO" && parada.avisoProximoAt == null,
    )
    .map(({ parada, enviosAntes }) => ({ envioId: parada.id, enviosAntes }));
}
