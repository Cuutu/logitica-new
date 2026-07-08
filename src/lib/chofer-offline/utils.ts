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

export function isLikelyNetworkError(err: unknown) {
  if (!isBrowserOnline()) return true;
  if (err instanceof TypeError) return true;
  return false;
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
