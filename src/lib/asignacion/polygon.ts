import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point, polygon as turfPolygon } from "@turf/helpers";

/** Vértice [lat, lng] — Leaflet order */
export type LatLng = [number, number];

/** Anillo cerrado o abierto de vértices [lat, lng] */
export type PolygonRing = LatLng[];

export function normalizeRing(ring: LatLng[]): LatLng[] {
  if (ring.length < 3) return ring;
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (first[0] === last[0] && first[1] === last[1]) return ring;
  return [...ring, first];
}

/** turf quiere [lng, lat] */
function toTurfCoords(ring: LatLng[]): [number, number][] {
  return normalizeRing(ring).map(([lat, lng]) => [lng, lat]);
}

export function parsePolygonJson(value: unknown): LatLng[] | null {
  if (!value) return null;
  if (!Array.isArray(value)) return null;
  const pts: LatLng[] = [];
  for (const item of value) {
    if (!Array.isArray(item) || item.length < 2) return null;
    const lat = Number(item[0]);
    const lng = Number(item[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    pts.push([lat, lng]);
  }
  return pts.length >= 3 ? pts : null;
}

export function pointInPolygon(
  lat: number,
  lng: number,
  ring: LatLng[],
): boolean {
  if (ring.length < 3) return false;
  try {
    const poly = turfPolygon([toTurfCoords(ring)]);
    return booleanPointInPolygon(point([lng, lat]), poly);
  } catch {
    return false;
  }
}

/** Bounding boxes overlap? (hint visual, no geometría exacta) */
export function bboxOverlap(a: LatLng[], b: LatLng[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  let aMinLat = Infinity,
    aMaxLat = -Infinity,
    aMinLng = Infinity,
    aMaxLng = -Infinity;
  let bMinLat = Infinity,
    bMaxLat = -Infinity,
    bMinLng = Infinity,
    bMaxLng = -Infinity;
  for (const [lat, lng] of a) {
    aMinLat = Math.min(aMinLat, lat);
    aMaxLat = Math.max(aMaxLat, lat);
    aMinLng = Math.min(aMinLng, lng);
    aMaxLng = Math.max(aMaxLng, lng);
  }
  for (const [lat, lng] of b) {
    bMinLat = Math.min(bMinLat, lat);
    bMaxLat = Math.max(bMaxLat, lat);
    bMinLng = Math.min(bMinLng, lng);
    bMaxLng = Math.max(bMaxLng, lng);
  }
  return !(
    aMaxLat < bMinLat ||
    aMinLat > bMaxLat ||
    aMaxLng < bMinLng ||
    aMinLng > bMaxLng
  );
}

/** Equirectangular local — suficiente para distancias cortas AMBA */
function toXY([lat, lng]: LatLng): [number, number] {
  const cos = Math.cos((lat * Math.PI) / 180);
  return [lng * cos, lat];
}

function dist2(a: [number, number], b: [number, number]) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

/** Distancia² del punto al segmento (proyección clamped) */
export function dist2PointToSegment(
  p: LatLng,
  a: LatLng,
  b: LatLng,
): number {
  const P = toXY(p);
  const A = toXY(a);
  const B = toXY(b);
  const abx = B[0] - A[0];
  const aby = B[1] - A[1];
  const apx = P[0] - A[0];
  const apy = P[1] - A[1];
  const ab2 = abx * abx + aby * aby;
  if (ab2 < 1e-18) return dist2(P, A);
  let t = (apx * abx + apy * aby) / ab2;
  t = Math.max(0, Math.min(1, t));
  const Q: [number, number] = [A[0] + t * abx, A[1] + t * aby];
  return dist2(P, Q);
}

/**
 * Inserta el click en el borde más cercano (estilo Roomix).
 * Con < 3 puntos (abierto): append.
 * Con ≥ 3 o cerrado: elige arista más cercana e inserta ahí — evita cruce.
 */
export function insertVertexSmart(
  ring: LatLng[],
  point: LatLng,
  closed: boolean,
): LatLng[] {
  if (ring.length === 0) return [point];
  if (ring.length < 2) return [...ring, point];
  if (ring.length < 3 && !closed) return [...ring, point];

  const n = ring.length;
  // Con ≥3 tratamos el anillo como casi-cerrado para elegir borde
  const edgeCount = n >= 3 || closed ? n : n - 1;

  let bestInsertAt = n;
  let bestDist = Infinity;

  for (let i = 0; i < edgeCount; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    if (edgeCount === n - 1 && i === n - 1) break;
    const d = dist2PointToSegment(point, a, b);
    if (d < bestDist) {
      bestDist = d;
      // Insertar después de i; si i = n-1 (borde cierre), append al final
      bestInsertAt = i + 1;
    }
  }

  const next = ring.slice();
  if (bestInsertAt >= n) {
    next.push(point);
  } else {
    next.splice(bestInsertAt, 0, point);
  }
  return next;
}

