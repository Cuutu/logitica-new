import type { LatLng } from "@/lib/route-optimize";

const DEFAULT_OSRM = "https://router.project-osrm.org";

export function getOsrmBaseUrl() {
  const url = process.env.OSRM_URL?.trim();
  return (url || DEFAULT_OSRM).replace(/\/$/, "");
}

type OsrmTableResponse = {
  code: string;
  distances?: number[][];
  durations?: number[][];
  message?: string;
};

type OsrmRouteResponse = {
  code: string;
  routes?: {
    distance: number;
    duration: number;
    geometry?: { coordinates: [number, number][] };
    legs?: { steps?: { name: string }[] }[];
  }[];
  message?: string;
};

type OsrmNearestResponse = {
  code: string;
  waypoints?: {
    location: [number, number];
    name: string;
    distance: number;
  }[];
  message?: string;
};

export type OsrmNearestWaypoint = {
  location: [number, number];
  name: string;
  distance: number;
};

export type RoadRouteResult = {
  distanceM: number;
  durationS: number;
  /** [lat, lng] para Leaflet */
  geometry: [number, number][];
  stepNames: string[];
};

export type RoadMatrix = {
  /** metros */
  distances: number[][];
  /** segundos */
  durations: number[][];
  nodeIds: (string | "depot")[];
};

function coordsParam(points: LatLng[]) {
  return points.map((p) => `${p.lng},${p.lat}`).join(";");
}

function radiusesParam(points: LatLng[], meters: number[]) {
  if (meters.length !== points.length) {
    return points.map(() => String(meters[0] ?? 50)).join(";");
  }
  return meters.map(String).join(";");
}

export async function fetchOsrmNearest(
  lat: number,
  lng: number,
  number = 5,
): Promise<OsrmNearestWaypoint[]> {
  const url = `${getOsrmBaseUrl()}/nearest/v1/driving/${lng},${lat}?number=${number}`;

  const res = await fetch(url, {
    next: { revalidate: 0 },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) return [];

  const data = (await res.json()) as OsrmNearestResponse;
  if (data.code !== "Ok" || !data.waypoints?.length) return [];

  return data.waypoints;
}

export async function fetchOsrmMatrix(
  points: LatLng[],
  nodeIds: (string | "depot")[],
): Promise<RoadMatrix> {
  if (points.length !== nodeIds.length) {
    throw new Error("OSRM: points e ids desalineados");
  }
  if (points.length < 2) {
    throw new Error("OSRM: se necesitan al menos 2 puntos");
  }

  const url = `${getOsrmBaseUrl()}/table/v1/driving/${coordsParam(points)}?annotations=distance,duration&radiuses=${radiusesParam(points, points.map((_, i) => (i === 0 ? 500 : 80)))}`;

  const res = await fetch(url, {
    next: { revalidate: 0 },
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    throw new Error(`OSRM table HTTP ${res.status}`);
  }

  const data = (await res.json()) as OsrmTableResponse;
  if (data.code !== "Ok" || !data.distances || !data.durations) {
    throw new Error(data.message ?? `OSRM table: ${data.code}`);
  }

  return {
    distances: data.distances,
    durations: data.durations,
    nodeIds,
  };
}

export async function fetchOsrmRoute(
  orderedPoints: LatLng[],
): Promise<RoadRouteResult | null> {
  if (orderedPoints.length < 2) return null;

  const radiuses = orderedPoints.map((_, i) => (i === 0 ? 500 : 80));
  const url = `${getOsrmBaseUrl()}/route/v1/driving/${coordsParam(orderedPoints)}?overview=full&geometries=geojson&steps=true&radiuses=${radiusesParam(orderedPoints, radiuses)}`;

  const res = await fetch(url, {
    next: { revalidate: 0 },
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) return null;

  const data = (await res.json()) as OsrmRouteResponse;
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) return null;

  const geometry: [number, number][] =
    route.geometry?.coordinates.map(([lng, lat]) => [lat, lng]) ?? [];

  const stepNames =
    route.legs?.flatMap((leg) => leg.steps?.map((s) => s.name) ?? []) ?? [];

  return {
    distanceM: route.distance,
    durationS: route.duration,
    geometry,
    stepNames,
  };
}

export function matrixDistanceKm(
  matrix: RoadMatrix,
  fromIdx: number,
  toIdx: number,
): number {
  const m = matrix.distances[fromIdx]?.[toIdx];
  if (m == null || !Number.isFinite(m)) return Infinity;
  return m / 1000;
}

export function orderedRoadDistanceKm(
  matrix: RoadMatrix,
  orderedStopIds: string[],
  idToIdx: Map<string, number>,
  startIdx: number,
): number {
  let total = 0;
  let prev = startIdx;
  for (const id of orderedStopIds) {
    const idx = idToIdx.get(id);
    if (idx == null) continue;
    total += matrixDistanceKm(matrix, prev, idx);
    prev = idx;
  }
  return total;
}

export function formatRoadDuration(seconds: number) {
  const min = Math.round(seconds / 60);
  if (min < 60) return `~${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `~${h} h ${m} min` : `~${h} h`;
}
