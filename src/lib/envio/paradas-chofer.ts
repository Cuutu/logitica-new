/**
 * Lógica pura de paradas del chofer (sin Prisma): sirve en servidor, cliente y cache offline.
 * - Número fijo de parada (posición original en la jornada).
 * - Orden de trabajo: en camino → asignadas → "reintentar más tarde" → cerradas.
 * - Etiquetas de tienda / pedido.
 */
import type { EstadoEnvio } from "@/generated/prisma/client";

/** Paradas que ya no requieren acción del chofer. */
export const ESTADOS_PARADA_CERRADA: readonly EstadoEnvio[] = [
  "ENTREGADO",
  "FALLIDO",
  "CANCELADO",
];

export function isParadaCerrada(estado: EstadoEnvio): boolean {
  return ESTADOS_PARADA_CERRADA.includes(estado);
}

function toTime(value: Date | string | number | null | undefined): number | null {
  if (value == null) return null;
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

export type ParadaOrdenable = {
  estado: EstadoEnvio;
  /** "Reintentar más tarde": la parada sigue abierta pero va al final. */
  postergadoAt?: Date | string | null;
};

export function isParadaPostergada(p: ParadaOrdenable): boolean {
  return (
    (p.estado === "EN_CAMINO" || p.estado === "ASIGNADO") &&
    toTime(p.postergadoAt) != null
  );
}

/**
 * 0 = en camino, 1 = asignada (sin salir), 2 = postergada,
 * 3 = cerrada, 4 = otros estados (no deberían estar en ruta).
 */
export function rangoParada(p: ParadaOrdenable): number {
  if (isParadaCerrada(p.estado)) return 3;
  if (p.estado === "EN_CAMINO" || p.estado === "ASIGNADO") {
    if (toTime(p.postergadoAt) != null) return 2;
    return p.estado === "EN_CAMINO" ? 0 : 1;
  }
  return 4;
}

/**
 * Compara solo por prioridad de trabajo (estado / postergada).
 * Las postergadas se ordenan entre sí por cuándo se postergaron.
 * Devuelve 0 si empatan: el desempate (posición en ruta) lo pone el llamador.
 */
export function compararPrioridadParadas(
  a: ParadaOrdenable,
  b: ParadaOrdenable,
): number {
  const ra = rangoParada(a);
  const rb = rangoParada(b);
  if (ra !== rb) return ra - rb;
  if (ra === 2) {
    return (toTime(a.postergadoAt) ?? 0) - (toTime(b.postergadoAt) ?? 0);
  }
  return 0;
}

/** Ordena para trabajar: prioridad y, a igual prioridad, posición fija en la ruta. */
export function ordenarParadas<T extends ParadaOrdenable>(
  items: readonly T[],
  posicion: (item: T) => number,
): T[] {
  return [...items].sort(
    (a, b) => compararPrioridadParadas(a, b) || posicion(a) - posicion(b),
  );
}

/**
 * Parada "Actual": primera en camino según el orden de trabajo (no postergada antes
 * que postergada); si ninguna salió todavía, la primera abierta.
 * `ordenadas` tiene que venir de `ordenarParadas`.
 */
export function elegirParadaActiva<T extends ParadaOrdenable>(
  ordenadas: readonly T[],
): T | undefined {
  return (
    ordenadas.find((p) => p.estado === "EN_CAMINO") ??
    ordenadas.find((p) => !isParadaCerrada(p.estado))
  );
}

/**
 * Número fijo de cada parada: posición original en la jornada.
 * Rutas por fecha de creación; dentro de cada ruta por `orden` (sin orden al final).
 * No depende del estado, así que no cambia al entregar ni al postergar.
 */
export function numerarParadas<
  R extends {
    id: string;
    createdAt: Date | string | number;
    envios: ReadonlyArray<{ id: string; orden: number | null }>;
  },
>(
  rutas: readonly R[],
): Array<{ envio: R["envios"][number]; ruta: R; rutaIndex: number; numero: number }> {
  type E = R["envios"][number];
  const rutasOrdenadas = [...rutas].sort((a, b) => {
    const d = (toTime(a.createdAt) ?? 0) - (toTime(b.createdAt) ?? 0);
    if (d !== 0) return d;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const out: Array<{ envio: E; ruta: R; rutaIndex: number; numero: number }> = [];
  let numero = 0;
  rutasOrdenadas.forEach((ruta, rutaIndex) => {
    const envios = [...ruta.envios].sort((a, b) => {
      const oa = a.orden ?? Number.POSITIVE_INFINITY;
      const ob = b.orden ?? Number.POSITIVE_INFINITY;
      if (oa !== ob) return oa < ob ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    for (const envio of envios) {
      numero += 1;
      out.push({ envio, ruta, rutaIndex, numero });
    }
  });
  return out;
}

/** Nombre de la tienda (o remitente particular) para mostrar en la tarjeta. */
export function etiquetaTiendaParada(e: {
  tipoOrigen: "CLIENTE" | "PARTICULAR";
  remitenteNombre?: string | null;
  clienteNombre?: string | null;
}): string | null {
  if (e.tipoOrigen === "PARTICULAR") {
    const remitente = e.remitenteNombre?.trim();
    return remitente ? `Particular · ${remitente}` : "Envío particular";
  }
  return e.clienteNombre?.trim() || null;
}

/** Número de pedido legible: el visible de la plataforma (#42) o, si no hay, el id externo. */
export function etiquetaPedidoParada(e: {
  externalOrderNumber?: string | null;
  externalId?: string | null;
}): string | null {
  const raw = e.externalOrderNumber?.trim() || e.externalId?.trim();
  if (!raw) return null;
  return raw.startsWith("#") ? raw : `#${raw}`;
}

export type JornadaResumen = {
  rutas: number;
  paradas: number;
  entregadas: number;
  fallidas: number;
  /** Cobros del día que quedaron en manos del chofer y todavía no se liquidaron. */
  aRendir: { cantidad: number; total: number; efectivo: number };
};

export function resumirJornada(
  rutas: ReadonlyArray<{ envios: ReadonlyArray<{ estado: EstadoEnvio }> }>,
  cobrosEnMano: ReadonlyArray<{
    importe: number | string | { toString(): string } | null;
    medioPago: string | null;
  }>,
): JornadaResumen {
  const envios = rutas.flatMap((r) => r.envios);
  let total = 0;
  let efectivo = 0;
  for (const c of cobrosEnMano) {
    const n = c.importe == null ? 0 : Number(c.importe.toString());
    if (!Number.isFinite(n)) continue;
    total += n;
    if (c.medioPago === "EFECTIVO") efectivo += n;
  }
  return {
    rutas: rutas.length,
    paradas: envios.length,
    entregadas: envios.filter((e) => e.estado === "ENTREGADO").length,
    fallidas: envios.filter((e) => e.estado === "FALLIDO").length,
    aRendir: { cantidad: cobrosEnMano.length, total, efectivo },
  };
}

/** Nota del evento FALLIDO: "Otro" usa solo la descripción; el resto, "Motivo. Detalle". */
export function armarNotaFallo(motivo: string, detalle: string): string {
  const extra = detalle.trim();
  if (motivo === "Otro") return extra || "Otro";
  return extra ? `${motivo}. ${extra}` : motivo;
}

/** "Mañana tenés 3 paradas" (null si no hay). */
export function textoAvisoManana(paradas: number): string | null {
  if (!Number.isFinite(paradas) || paradas <= 0) return null;
  return paradas === 1 ? "Mañana tenés 1 parada" : `Mañana tenés ${paradas} paradas`;
}
