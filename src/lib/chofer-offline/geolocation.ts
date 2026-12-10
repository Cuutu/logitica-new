import { getLocationForDelivery, type LatLngTarget } from "@/lib/location";

export type GpsPermissionState = "granted" | "denied" | "prompt" | "unsupported";

export type GpsResult =
  | { ok: true; lat: number; lng: number; accuracy?: number }
  | { ok: false; reason: "unsupported" | "denied" | "timeout" | "unavailable" };

export async function getGpsPermissionState(): Promise<GpsPermissionState> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return "unsupported";
  }
  try {
    const perm = await navigator.permissions.query({ name: "geolocation" });
    return perm.state as GpsPermissionState;
  } catch {
    return "prompt";
  }
}

export function getCurrentPosition(
  timeoutMs = 12_000,
  options?: {
    enableHighAccuracy?: boolean;
    maximumAge?: number;
  },
): Promise<GpsResult> {
  const enableHighAccuracy = options?.enableHighAccuracy ?? true;
  const maximumAge = options?.maximumAge ?? 5_000;

  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ ok: false, reason: "unsupported" });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({ ok: false, reason: "denied" });
        } else if (err.code === err.TIMEOUT) {
          resolve({ ok: false, reason: "timeout" });
        } else {
          resolve({ ok: false, reason: "unavailable" });
        }
      },
      { enableHighAccuracy, timeout: timeoutMs, maximumAge },
    );
  });
}

/**
 * GPS rápido al marcar entrega — no bloquea al chofer esperando señal fina.
 * Pasa por getLocationForDelivery: en desarrollo puede devolver la ubicación
 * simulada (la del pedido, `target`). En producción usa el GPS real con las
 * mismas opciones de siempre.
 */
export async function getDeliveryPosition(target?: LatLngTarget | null): Promise<{
  lat: number;
  lng: number;
} | null> {
  const pos = await Promise.race([
    getLocationForDelivery({
      target,
      positionOptions: {
        enableHighAccuracy: false,
        maximumAge: 60_000,
        timeout: 5_000,
      },
    }).catch(() => null),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), 3_500);
    }),
  ]);

  if (!pos) return null;
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export function gpsReasonLabel(reason: string) {
  const labels: Record<string, string> = {
    unsupported: "GPS no disponible en este dispositivo",
    denied: "Activá ubicación para tukit en ajustes del navegador",
    timeout: "GPS tardó mucho — reintentá al aire libre",
    unavailable: "No se pudo obtener ubicación",
  };
  return labels[reason] ?? "Sin GPS";
}
