export const CHOFER_PUSH_DISMISS_KEY = "reparto-push-dismissed";
export const CHOFER_PUSH_SUBSCRIBED_KEY = "reparto-push-subscribed";

export function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function vapidPublicKeyClient() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
}

export function isPushApiAvailable() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator
  );
}

export function markPushSubscribedLocal() {
  localStorage.setItem(CHOFER_PUSH_SUBSCRIBED_KEY, "1");
  localStorage.removeItem(CHOFER_PUSH_DISMISS_KEY);
}

export function markPushDismissedLocal() {
  localStorage.setItem(CHOFER_PUSH_DISMISS_KEY, "1");
}

export function clearPushDismissedLocal() {
  localStorage.removeItem(CHOFER_PUSH_DISMISS_KEY);
}

export function clearPushSubscribedLocal() {
  localStorage.removeItem(CHOFER_PUSH_SUBSCRIBED_KEY);
}

export type ChoferPushUiState =
  | "unsupported"
  | "not_configured"
  | "denied"
  | "inactive"
  | "active";

export async function getChoferPushUiState(): Promise<ChoferPushUiState> {
  if (!isPushApiAvailable()) return "unsupported";
  if (!vapidPublicKeyClient()) return "not_configured";
  if (Notification.permission === "denied") return "denied";

  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) return "active";
  } catch {
    return "inactive";
  }

  return "inactive";
}

export async function getBrowserPushSubscription() {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function subscribeBrowserPush() {
  const vapid = vapidPublicKeyClient();
  if (!vapid) return { error: "Push no configurado en el servidor" as const };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      error:
        permission === "denied"
          ? "Permiso denegado — habilitalo en ajustes del navegador"
          : "Sin permiso de notificaciones",
    } as const;
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid),
    });
  }

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { error: "Suscripción push inválida" as const };
  }

  return {
    subscription: {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    },
  } as const;
}

export async function unsubscribeBrowserPush() {
  const sub = await getBrowserPushSubscription();
  if (!sub) return { endpoint: null as string | null };
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return { endpoint };
}
