import { haversineKm, type LatLng } from "@/lib/route-optimize";
import { fetchOsrmNearest } from "@/lib/routing/osrm";

/** Nombres típicos de autopistas / accesos en Argentina */
const MOTORWAY_NAME_RE =
  /autopista|autov[ií]a|\b25 de mayo\b|\bgeneral paz\b|panamericana|ring vial|acceso\s+(norte|sur|oeste|este)|\bruta\s+(nacional|provincial)\s*\d|\brn\s*\d|\brp\s*\d/i;

const MAX_SNAP_DISTANCE_M = 120;
const METERS_PER_DEG_LAT = 111_320;

export function isMotorwayRoadName(name: string | undefined | null): boolean {
  if (!name?.trim()) return false;
  return MOTORWAY_NAME_RE.test(name);
}

function offsetMeters(
  lat: number,
  lng: number,
  northM: number,
  eastM: number,
): LatLng {
  const cosLat = Math.cos((lat * Math.PI) / 180);
  return {
    lat: lat + northM / METERS_PER_DEG_LAT,
    lng: lng + eastM / (METERS_PER_DEG_LAT * Math.max(cosLat, 0.2)),
  };
}

function waypointToLatLng(location: [number, number]): LatLng {
  return { lat: location[1], lng: location[0] };
}

async function pickStreetNear(
  lat: number,
  lng: number,
  minRingM = 0,
): Promise<LatLng | null> {
  const ringsM = [0, 25, 50, 75, 100, 120];

  for (const ringM of ringsM) {
    if (ringM < minRingM) continue;

    const origins: LatLng[] =
      ringM === 0
        ? [{ lat, lng }]
        : [
            { lat, lng },
            ...Array.from({ length: 8 }, (_, i) => {
              const angle = (i * Math.PI) / 4;
              return offsetMeters(
                lat,
                lng,
                Math.cos(angle) * ringM,
                Math.sin(angle) * ringM,
              );
            }),
          ];

    for (const origin of origins) {
      const candidates = await fetchOsrmNearest(origin.lat, origin.lng, 5);
      for (const c of candidates) {
        if (isMotorwayRoadName(c.name)) continue;
        if (c.distance > MAX_SNAP_DISTANCE_M) continue;

        const snapped = waypointToLatLng(c.location);
        if (haversineKm({ lat, lng }, snapped) * 1000 > MAX_SNAP_DISTANCE_M) {
          continue;
        }
        return snapped;
      }
    }
  }

  return null;
}

/**
 * Corrige coords que OSRM snappea a autopista cuando el domicilio está en calle de abajo.
 */
export async function resolveDeliveryCoords(
  lat: number,
  lng: number,
  options?: { minOffsetM?: number },
): Promise<LatLng> {
  const original = { lat, lng };
  const minOffsetM = options?.minOffsetM ?? 0;
  const nearest = await fetchOsrmNearest(lat, lng, 5);
  const primary = nearest[0];

  const snappedToMotorway =
    !!primary &&
    (isMotorwayRoadName(primary.name) ||
      (primary.distance < 12 && !primary.name?.trim()));

  if (!snappedToMotorway && minOffsetM === 0) {
    const good = nearest.find(
      (c) => !isMotorwayRoadName(c.name) && c.distance <= MAX_SNAP_DISTANCE_M,
    );
    if (good) return waypointToLatLng(good.location);
  }

  const ringStart = snappedToMotorway ? Math.max(25, minOffsetM) : minOffsetM;
  const fixed = await pickStreetNear(lat, lng, ringStart);
  return fixed ?? original;
}

export async function resolveDeliveryPoints<T extends LatLng>(
  points: T[],
): Promise<T[]> {
  const resolved: T[] = [];
  for (const point of points) {
    const fixed = await resolveDeliveryCoords(point.lat, point.lng);
    resolved.push({ ...point, lat: fixed.lat, lng: fixed.lng });
  }
  return resolved;
}

export function coordsChangedEnough(a: LatLng, b: LatLng, minM = 12): boolean {
  return haversineKm(a, b) * 1000 >= minM;
}
