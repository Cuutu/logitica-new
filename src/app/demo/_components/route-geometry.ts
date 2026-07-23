import type { DemoOrder } from "./types";
import { DEMO_DEPOT } from "./mock-data";

export function haversineM(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Nearest-neighbor desde depósito. */
export function optimizeOrderSequence(stops: DemoOrder[]): DemoOrder[] {
  if (stops.length <= 1) return stops.map((s, i) => ({ ...s, orden: i + 1 }));

  const remaining = [...stops];
  const ordered: DemoOrder[] = [];
  let cursor = { lat: DEMO_DEPOT.lat, lng: DEMO_DEPOT.lng };

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineM(cursor, remaining[i]!);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0]!;
    ordered.push(next);
    cursor = { lat: next.lat, lng: next.lng };
  }

  return ordered.map((s, i) => ({ ...s, orden: i + 1 }));
}
