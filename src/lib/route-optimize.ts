import { DEFAULT_MAP_CENTER } from "@/lib/constants";

export type LatLng = { lat: number; lng: number };

export type StopPoint = {
  id: string;
  lat: number;
  lng: number;
};

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function routeDistanceKm(
  orderedIds: string[],
  stopsById: Map<string, StopPoint>,
  start: LatLng,
): number {
  let total = 0;
  let prev: LatLng = start;
  for (const id of orderedIds) {
    const stop = stopsById.get(id);
    if (!stop) continue;
    total += haversineKm(prev, stop);
    prev = stop;
  }
  return total;
}

function nearestNeighbor(
  ids: string[],
  stopsById: Map<string, StopPoint>,
  start: LatLng,
): string[] {
  const remaining = new Set(ids);
  const result: string[] = [];
  let current = start;

  while (remaining.size > 0) {
    let bestId: string | null = null;
    let bestDist = Infinity;

    for (const id of remaining) {
      const stop = stopsById.get(id);
      if (!stop) {
        remaining.delete(id);
        continue;
      }
      const d = haversineKm(current, stop);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
      }
    }

    if (!bestId) break;
    result.push(bestId);
    remaining.delete(bestId);
    current = stopsById.get(bestId)!;
  }

  return result;
}

function twoOptImprove(
  route: string[],
  stopsById: Map<string, StopPoint>,
  start: LatLng,
): string[] {
  if (route.length < 4) return route;

  let best = [...route];
  let bestDist = routeDistanceKm(best, stopsById, start);
  let improved = true;

  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 2; j < best.length; j++) {
        const candidate = [
          ...best.slice(0, i + 1),
          ...best.slice(i + 1, j + 1).reverse(),
          ...best.slice(j + 1),
        ];
        const dist = routeDistanceKm(candidate, stopsById, start);
        if (dist + 0.001 < bestDist) {
          best = candidate;
          bestDist = dist;
          improved = true;
        }
      }
    }
  }

  return best;
}

export type OptimizeRouteInput = {
  /** Orden actual (ids) */
  orderedIds: string[];
  stops: StopPoint[];
  /** Prefijo fijo — no se reordena (entregadas, en camino, etc.) */
  lockedPrefixIds?: string[];
  /** Punto de salida; default depósito CABA */
  start?: LatLng;
};

export type OptimizeRouteResult = {
  orderedIds: string[];
  distanceKm: number;
  previousDistanceKm: number;
  savedKm: number;
  skippedIds: string[];
  optimizedCount: number;
};

export function optimizeRouteOrder(input: OptimizeRouteInput): OptimizeRouteResult {
  const start = input.start ?? DEFAULT_MAP_CENTER;
  const stopsById = new Map(input.stops.map((s) => [s.id, s]));

  const lockedSet = new Set(input.lockedPrefixIds ?? []);
  const prefix: string[] = [];
  const middle: string[] = [];
  const skippedIds: string[] = [];

  for (const id of input.orderedIds) {
    if (lockedSet.has(id)) {
      prefix.push(id);
    } else if (!stopsById.has(id)) {
      skippedIds.push(id);
      middle.push(id);
    } else {
      middle.push(id);
    }
  }

  const withCoords = middle.filter((id) => stopsById.has(id));
  const withoutCoords = middle.filter((id) => !stopsById.has(id));

  let anchor = start;
  if (prefix.length > 0) {
    const lastLocked = [...prefix].reverse().find((id) => stopsById.has(id));
    if (lastLocked) anchor = stopsById.get(lastLocked)!;
  }

  const previousOrder = [...prefix, ...middle];
  const previousDistanceKm = routeDistanceKm(
    previousOrder.filter((id) => stopsById.has(id)),
    stopsById,
    start,
  );

  let optimized = nearestNeighbor(withCoords, stopsById, anchor);
  optimized = twoOptImprove(optimized, stopsById, anchor);

  const orderedIds = [...prefix, ...optimized, ...withoutCoords];
  const distanceKm = routeDistanceKm(
    orderedIds.filter((id) => stopsById.has(id)),
    stopsById,
    start,
  );

  return {
    orderedIds,
    distanceKm,
    previousDistanceKm,
    savedKm: Math.max(0, previousDistanceKm - distanceKm),
    skippedIds,
    optimizedCount: withCoords.length,
  };
}

export function formatRouteDistance(km: number) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export type ParadaSinUbicacion = {
  id: string;
  destinatario: string;
  direccion: string;
};

/** Paradas salteadas por no tener coordenadas, en el orden de la ruta. */
export function paradasSinUbicacion<
  T extends { id: string; destinatario: string; direccion: string },
>(skippedIds: string[], envios: T[]): ParadaSinUbicacion[] {
  const byId = new Map(envios.map((e) => [e.id, e]));
  return skippedIds.flatMap((id) => {
    const e = byId.get(id);
    return e ? [{ id, destinatario: e.destinatario, direccion: e.direccion }] : [];
  });
}

/** "Ana, Beto y 2 más" — para avisos cortos. */
export function resumirNombres(nombres: string[], max = 3): string {
  const n = nombres.length;
  if (n === 0) return "";
  if (n <= max) {
    return n === 1
      ? nombres[0]!
      : `${nombres.slice(0, -1).join(", ")} y ${nombres[n - 1]}`;
  }
  return `${nombres.slice(0, max).join(", ")} y ${n - max} más`;
}

/** Aviso al operador cuando paradas sin ubicación quedaron al final. */
export function avisoParadasSinUbicacion(paradas: { destinatario: string }[]) {
  const n = paradas.length;
  if (n === 0) return null;
  return {
    titulo:
      n === 1
        ? "1 parada sin ubicación quedó al final"
        : `${n} paradas sin ubicación quedaron al final`,
    detalle: `${resumirNombres(paradas.map((p) => p.destinatario))}. No se pudieron ubicar en el mapa: corregí la dirección o marcá el punto desde el detalle del envío.`,
  };
}
