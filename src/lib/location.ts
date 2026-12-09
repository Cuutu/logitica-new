import { DEFAULT_MAP_CENTER } from "@/lib/constants";

/**
 * Ubicación del chofer para registrar entregas/incidencias.
 *
 * Modo simulación: devuelve coordenadas fijas en vez de pedirle el GPS al
 * navegador, para probar el flujo de la app chofer sin estar en la dirección.
 *
 * - Desarrollo (`next dev`): activo por defecto; se apaga con la bandera en "false".
 * - Build de producción (`next build`, Vercel): solo si se configuran las TRES
 *   variables — bandera, permiso explícito y fecha de vencimiento. Pasada la
 *   fecha se apaga solo. Pensado para probar antes de tener usuarios reales.
 *
 * Variables (NEXT_PUBLIC_: se fijan en el build, cambiar = redeploy):
 * - NEXT_PUBLIC_LOCATION_SIMULATION: "true" | "false"
 * - NEXT_PUBLIC_ALLOW_PROD_SIMULATION: "true" (obligatoria en producción)
 * - NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL: "AAAA-MM-DD", último día inclusive, hora AR
 *   (obligatoria en producción)
 * - NEXT_PUBLIC_SIMULATED_LAT / NEXT_PUBLIC_SIMULATED_LNG: posición si el pedido no tiene coords
 * - NEXT_PUBLIC_SIMULATED_ACCURACY: precisión en metros (default 5)
 */

export type LatLngTarget = {
  lat?: number | null;
  lng?: number | null;
};

const DEFAULT_SIMULATED_ACCURACY_M = 5;

export type LocationSimulationStatus =
  | { enabled: true; until: Date | null }
  | {
      enabled: false;
      reason:
        | "flag_off"
        | "prod_not_allowed"
        | "prod_missing_until"
        | "expired";
    };

/** Fin del día (hora Argentina) de una fecha AAAA-MM-DD, o null si es inválida. */
export function parseSimulationUntil(raw: string | undefined): Date | null {
  const v = raw?.trim();
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T23:59:59.999-03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getLocationSimulationStatus(
  now: Date = new Date(),
): LocationSimulationStatus {
  const nodeEnv = process.env.NODE_ENV;
  const flag = process.env.NEXT_PUBLIC_LOCATION_SIMULATION?.trim().toLowerCase();

  if (nodeEnv !== "production") {
    if (flag === "false") return { enabled: false, reason: "flag_off" };
    if (flag === "true" || nodeEnv === "development") {
      return { enabled: true, until: null };
    }
    return { enabled: false, reason: "flag_off" };
  }

  // Producción: decisión explícita (bandera + permiso + vencimiento).
  if (flag !== "true") return { enabled: false, reason: "flag_off" };
  if (process.env.NEXT_PUBLIC_ALLOW_PROD_SIMULATION?.trim().toLowerCase() !== "true") {
    return { enabled: false, reason: "prod_not_allowed" };
  }
  const until = parseSimulationUntil(process.env.NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL);
  if (!until) return { enabled: false, reason: "prod_missing_until" };
  if (now.getTime() > until.getTime()) return { enabled: false, reason: "expired" };
  return { enabled: true, until };
}

export function isLocationSimulationEnabled(now: Date = new Date()): boolean {
  return getLocationSimulationStatus(now).enabled;
}

function parseNumber(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function isValidCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/**
 * Coordenadas simuladas. Prioridad: ubicación del pedido → env → centro default.
 * Usar la del pedido hace que cualquier chequeo de distancia pase naturalmente.
 */
export function getSimulatedCoords(target?: LatLngTarget | null): {
  lat: number;
  lng: number;
  accuracy: number;
} {
  const accuracy =
    parseNumber(process.env.NEXT_PUBLIC_SIMULATED_ACCURACY) ??
    DEFAULT_SIMULATED_ACCURACY_M;

  if (target && isValidCoord(target.lat, target.lng)) {
    return { lat: target.lat, lng: target.lng as number, accuracy };
  }

  const envLat = parseNumber(process.env.NEXT_PUBLIC_SIMULATED_LAT);
  const envLng = parseNumber(process.env.NEXT_PUBLIC_SIMULATED_LNG);
  if (isValidCoord(envLat, envLng)) {
    return { lat: envLat, lng: envLng as number, accuracy };
  }

  return { ...DEFAULT_MAP_CENTER, accuracy };
}

function buildPosition(coords: {
  lat: number;
  lng: number;
  accuracy: number;
}): GeolocationPosition {
  const c = {
    latitude: coords.lat,
    longitude: coords.lng,
    accuracy: coords.accuracy,
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  };
  return {
    coords: { ...c, toJSON: () => c } as GeolocationCoordinates,
    timestamp: Date.now(),
    toJSON() {
      return { coords: c, timestamp: this.timestamp };
    },
  } as GeolocationPosition;
}

export type LocationForDeliveryOptions = {
  /** Ubicación del pedido: en simulación se usa como posición del chofer. */
  target?: LatLngTarget | null;
  /** Opciones de la Geolocation API (modo real). */
  positionOptions?: PositionOptions;
};

/**
 * Posición del chofer al marcar entrega. Rechaza con el error de la
 * Geolocation API (o uno "unsupported") igual que getCurrentPosition.
 */
export function getLocationForDelivery(
  options: LocationForDeliveryOptions = {},
): Promise<GeolocationPosition> {
  if (isLocationSimulationEnabled()) {
    return Promise.resolve(buildPosition(getSimulatedCoords(options.target)));
  }

  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      ...options.positionOptions,
    });
  });
}
