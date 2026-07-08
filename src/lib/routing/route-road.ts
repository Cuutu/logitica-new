import type { StopPoint } from "@/lib/route-optimize";
import { DEFAULT_MAP_CENTER } from "@/lib/constants";
import {
  fetchOsrmMatrix,
  fetchOsrmRoute,
  matrixDistanceKm,
  orderedRoadDistanceKm,
  type RoadMatrix,
} from "@/lib/routing/osrm";
import {
  isMotorwayRoadName,
  resolveDeliveryCoords,
  resolveDeliveryPoints,
} from "@/lib/routing/delivery-coords";
import {
  optimizeRouteOrder,
  type OptimizeRouteInput,
  type OptimizeRouteResult,
} from "@/lib/route-optimize";

function nnMatrix(
  ids: string[],
  idToIdx: Map<string, number>,
  matrix: RoadMatrix,
  startIdx: number,
): string[] {
  const remaining = new Set(ids);
  const result: string[] = [];
  let prev = startIdx;

  while (remaining.size > 0) {
    let bestId: string | null = null;
    let bestD = Infinity;

    for (const id of remaining) {
      const idx = idToIdx.get(id);
      if (idx == null) continue;
      const d = matrixDistanceKm(matrix, prev, idx);
      if (d < bestD) {
        bestD = d;
        bestId = id;
      }
    }

    if (!bestId) break;
    result.push(bestId);
    remaining.delete(bestId);
    prev = idToIdx.get(bestId)!;
  }

  return result;
}

function twoOptMatrix(
  route: string[],
  idToIdx: Map<string, number>,
  matrix: RoadMatrix,
  startIdx: number,
): string[] {
  if (route.length < 4) return route;

  let best = [...route];
  let bestDist = orderedRoadDistanceKm(matrix, best, idToIdx, startIdx);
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
        const dist = orderedRoadDistanceKm(matrix, candidate, idToIdx, startIdx);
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

export type RoadOptimizeResult = OptimizeRouteResult & {
  routingMode: "road" | "haversine";
  durationMin: number | null;
};

export async function optimizeRouteOrderByRoad(
  input: OptimizeRouteInput,
): Promise<RoadOptimizeResult> {
  const start = input.start ?? DEFAULT_MAP_CENTER;
  const stopsById = new Map(input.stops.map((s) => [s.id, s]));
  const lockedSet = new Set(input.lockedPrefixIds ?? []);

  const prefix: string[] = [];
  const middle: string[] = [];
  const skippedIds: string[] = [];

  for (const id of input.orderedIds) {
    if (lockedSet.has(id)) prefix.push(id);
    else if (!stopsById.has(id)) {
      skippedIds.push(id);
      middle.push(id);
    } else middle.push(id);
  }

  const withCoords = middle.filter((id) => stopsById.has(id));
  const withoutCoords = middle.filter((id) => !stopsById.has(id));

  const fallback = (): RoadOptimizeResult => {
    const base = optimizeRouteOrder(input);
    return { ...base, routingMode: "haversine", durationMin: null };
  };

  if (withCoords.length < 2) {
    const base = optimizeRouteOrder(input);
    return { ...base, routingMode: "haversine", durationMin: null };
  }

  try {
    const nodeIds: (string | "depot")[] = ["depot"];
    const rawPoints = [{ lat: start.lat, lng: start.lng }];
    const resolvedStops = await resolveDeliveryPoints(input.stops);
    const stopsByIdResolved = new Map(resolvedStops.map((s) => [s.id, s]));

    for (const id of input.stops.map((s) => s.id)) {
      const stop = stopsByIdResolved.get(id);
      if (!stop) continue;
      nodeIds.push(id);
      rawPoints.push(stop);
    }

    const matrix = await fetchOsrmMatrix(rawPoints, nodeIds);
    const idToIdx = new Map<string, number>();
    nodeIds.forEach((nid, i) => {
      if (nid !== "depot") idToIdx.set(nid, i);
    });

    let startIdx = 0;
    if (prefix.length > 0) {
      const lastLocked = [...prefix].reverse().find((id) => idToIdx.has(id));
      if (lastLocked) startIdx = idToIdx.get(lastLocked)!;
    }

    const previousOrder = [...prefix, ...middle].filter((id) =>
      idToIdx.has(id),
    );
    const previousDistanceKm = orderedRoadDistanceKm(
      matrix,
      previousOrder,
      idToIdx,
      0,
    );

    let optimized = nnMatrix(withCoords, idToIdx, matrix, startIdx);
    optimized = twoOptMatrix(optimized, idToIdx, matrix, startIdx);

    const orderedIds = [...prefix, ...optimized, ...withoutCoords];
    const finalOrder = orderedIds.filter((id) => idToIdx.has(id));
    const distanceKm = orderedRoadDistanceKm(matrix, finalOrder, idToIdx, 0);

    let durationMin: number | null = null;
    const routePoints = [
      start,
      ...finalOrder.map((id) => stopsByIdResolved.get(id)!),
    ];
    let route = await fetchOsrmRoute(routePoints);
    if (route?.stepNames.some(isMotorwayRoadName)) {
      const forced = await Promise.all(
        routePoints.map(async (p, i) =>
          i === 0 ? p : resolveDeliveryCoords(p.lat, p.lng, { minOffsetM: 50 }),
        ),
      );
      route = await fetchOsrmRoute(forced);
    }
    if (route) {
      durationMin = Math.round(route.durationS / 60);
    }

    return {
      orderedIds,
      distanceKm,
      previousDistanceKm,
      savedKm: Math.max(0, previousDistanceKm - distanceKm),
      skippedIds,
      optimizedCount: withCoords.length,
      routingMode: "road",
      durationMin,
    };
  } catch {
    return fallback();
  }
}

export async function fetchRoadRouteForStops(input: {
  start?: { lat: number; lng: number };
  stops: StopPoint[];
  orderedIds: string[];
}) {
  const start = input.start ?? DEFAULT_MAP_CENTER;
  const resolvedStops = await resolveDeliveryPoints(input.stops);
  const byId = new Map(resolvedStops.map((s) => [s.id, s]));

  const points = [
    start,
    ...input.orderedIds
      .map((id) => byId.get(id))
      .filter((s): s is StopPoint => !!s),
  ];

  if (points.length < 2) return null;

  try {
    let route = await fetchOsrmRoute(points);
    if (route?.stepNames.some(isMotorwayRoadName)) {
      const forced = await Promise.all(
        points.map(async (p, i) =>
          i === 0 ? p : resolveDeliveryCoords(p.lat, p.lng, { minOffsetM: 50 }),
        ),
      );
      route = await fetchOsrmRoute(forced);
    }
    return route;
  } catch {
    return null;
  }
}
