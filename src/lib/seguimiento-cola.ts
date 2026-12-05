import type { EstadoEnvio } from "@/generated/prisma/client";

/**
 * Cola de entregas del chofer tal como la ve en su lista del día.
 * Lógica pura: la usan el seguimiento público ("faltan N pedidos") y el aviso
 * "tu pedido está cerca", así ambos cuentan exactamente lo mismo.
 */

/** Estados que ya no ocupan lugar en la cola. */
export const ESTADOS_PARADA_TERMINADA: readonly EstadoEnvio[] = [
  "ENTREGADO",
  "FALLIDO",
  "CANCELADO",
  "REPROGRAMADO",
];

export type ParadaCola = {
  id: string;
  estado: EstadoEnvio;
  orden: number | null;
  /** createdAt de la ruta (ms o Date): las rutas se recorren en orden de creación. */
  rutaCreatedAt: number | Date;
  /** "Reintentar más tarde": la parada va al final, en el orden en que se postergó. */
  postergadoAt: Date | null;
};

export function esParadaPendiente(estado: EstadoEnvio) {
  return !ESTADOS_PARADA_TERMINADA.includes(estado);
}

function toMs(value: number | Date) {
  return typeof value === "number" ? value : value.getTime();
}

/** EN_CAMINO primero (ya salió), después lo asignado sin iniciar. */
function estadoRank(estado: EstadoEnvio) {
  if (estado === "EN_CAMINO") return 0;
  if (estado === "ASIGNADO") return 1;
  return 2;
}

/**
 * Paradas pendientes en el orden en que el chofer las va a visitar:
 * 1. las no postergadas: EN_CAMINO antes que ASIGNADO, por ruta (createdAt) y `orden`;
 * 2. al final las postergadas, por `postergadoAt` (la primera postergada va primero).
 */
export function ordenarParadasPendientes<T extends ParadaCola>(paradas: T[]): T[] {
  const pendientes = paradas.filter((p) => esParadaPendiente(p.estado));
  return [...pendientes].sort((a, b) => {
    const aPost = a.postergadoAt != null;
    const bPost = b.postergadoAt != null;
    if (aPost !== bPost) return aPost ? 1 : -1;
    if (aPost && bPost) {
      const diff = a.postergadoAt!.getTime() - b.postergadoAt!.getTime();
      if (diff !== 0) return diff;
    }
    const rank = estadoRank(a.estado) - estadoRank(b.estado);
    if (rank !== 0) return rank;
    const ruta = toMs(a.rutaCreatedAt) - toMs(b.rutaCreatedAt);
    if (ruta !== 0) return ruta;
    const orden = (a.orden ?? 999) - (b.orden ?? 999);
    if (orden !== 0) return orden;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Lugar del envío en la cola del chofer.
 * `enviosAntes` = entregas que el chofer hace antes de la tuya (0 = sos la próxima).
 * `null` si el envío ya terminó o no está en la cola.
 */
export function posicionEnCola(
  envioId: string,
  paradas: ParadaCola[],
): { enviosAntes: number; totalPendientes: number } | null {
  const ordenadas = ordenarParadasPendientes(paradas);
  const idx = ordenadas.findIndex((p) => p.id === envioId);
  if (idx < 0) return null;
  return { enviosAntes: idx, totalPendientes: ordenadas.length };
}
