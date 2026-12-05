const PING_URL = "/api/chofer/ping";
const PING_TIMEOUT_MS = 4_000;

/** navigator.onLine miente a veces — verificamos con fetch corto */
export async function checkRealConnectivity(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PING_TIMEOUT_MS);
    const res = await fetch(PING_URL, {
      method: "GET",
      cache: "no-store",
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export function isBrowserOnline() {
  // Node (SSR/tests) tiene `navigator` pero sin `onLine`.
  return typeof navigator !== "undefined" && typeof navigator.onLine === "boolean"
    ? navigator.onLine
    : true;
}

/** Online según navegador + ping real cuando hace falta */
export async function isEffectivelyOnline(): Promise<boolean> {
  if (!isBrowserOnline()) return false;
  return checkRealConnectivity();
}
