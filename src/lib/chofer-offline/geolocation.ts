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

export function getCurrentPosition(timeoutMs = 12_000): Promise<GpsResult> {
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
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 5_000 },
    );
  });
}

export function gpsReasonLabel(reason: string) {
  const labels: Record<string, string> = {
    unsupported: "GPS no disponible en este dispositivo",
    denied: "Activá ubicación para Reparto en ajustes del navegador",
    timeout: "GPS tardó mucho — reintentá al aire libre",
    unavailable: "No se pudo obtener ubicación",
  };
  return labels[reason] ?? "Sin GPS";
}
