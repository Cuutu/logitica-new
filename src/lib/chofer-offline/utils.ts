import {
  isBrowserOnline,
  checkRealConnectivity,
  isEffectivelyOnline,
} from "@/lib/chofer-offline/connectivity";

export { isBrowserOnline, checkRealConnectivity, isEffectivelyOnline };

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(",") ? result.split(",")[1]! : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function base64ToFile(base64: string, mime: string, name: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: mime });
}

export function arrayBufferToFile(buf: ArrayBuffer, mime: string, name: string) {
  return new File([buf], name, { type: mime });
}

export function newOfflineId() {
  return crypto.randomUUID();
}

/** Mensajes de fetch caído en Chrome / Firefox / Safari y respuestas cortadas. */
const NETWORK_ERROR_MESSAGE =
  /failed to fetch|fetch failed|networkerror|network request failed|load failed|network connection was lost|internet connection appears to be offline|unexpected response was received from the server/i;

/**
 * ¿El error es de red (sin señal, request cortado) y no del servidor?
 * Solo estos van a la cola offline; un error de negocio se muestra al chofer.
 */
export function isLikelyNetworkError(err: unknown) {
  if (!isBrowserOnline()) return true;
  // fetch() rechaza con TypeError cuando no hay red.
  if (err instanceof TypeError) return true;
  if (
    typeof DOMException !== "undefined" &&
    err instanceof DOMException &&
    (err.name === "AbortError" ||
      err.name === "NetworkError" ||
      err.name === "TimeoutError")
  ) {
    return true;
  }
  const msg =
    err instanceof Error ? err.message : typeof err === "string" ? err : "";
  return NETWORK_ERROR_MESSAGE.test(msg);
}

function validCoords(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function normalizeForCompare(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** "Av. Siempre Viva 123, Lanús" — no repite la localidad si ya está en la dirección. */
export function direccionConLocalidad(
  direccion: string,
  localidad?: string | null,
): string {
  const dir = direccion.trim();
  const loc = localidad?.trim();
  if (!loc) return dir;
  if (normalizeForCompare(dir).includes(normalizeForCompare(loc))) return dir;
  return dir ? `${dir}, ${loc}` : loc;
}

/** Link de navegación: usa coordenadas si las hay; si no, "dirección, localidad". */
export function choferNavUrl(
  destino: {
    direccion: string;
    localidad?: string | null;
    lat?: number | null;
    lng?: number | null;
  },
  provider: "google" | "waze",
): string {
  const coords = validCoords(destino.lat, destino.lng);
  if (coords) {
    const ll = `${coords.lat},${coords.lng}`;
    if (provider === "waze") return `https://waze.com/ul?ll=${ll}&navigate=yes`;
    return `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
  }
  const q = encodeURIComponent(
    direccionConLocalidad(destino.direccion, destino.localidad),
  );
  if (provider === "waze") return `https://waze.com/ul?q=${q}&navigate=yes`;
  return `https://www.google.com/maps/dir/?api=1&destination=${q}`;
}

/** Teléfono AR para wa.me / tel: */
export function choferPhoneHref(telefono: string, channel: "tel" | "whatsapp") {
  const digits = telefono.replace(/\D/g, "");
  if (channel === "tel") return `tel:${digits}`;
  let wa = digits;
  if (!wa.startsWith("54")) {
    wa = `549${wa.replace(/^0/, "")}`;
  }
  return `https://wa.me/${wa}`;
}
