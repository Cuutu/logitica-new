import { subscribeChoferPush } from "@/app/chofer/actions";
import {
  CHOFER_PUSH_DISMISS_KEY,
  getChoferPushUiState,
  markPushSubscribedLocal,
  subscribeBrowserPush,
} from "@/lib/chofer-push/client";

export async function activateChoferPushFlow(): Promise<
  { ok: true } | { error: string; denied?: boolean }
> {
  const browser = await subscribeBrowserPush();
  if ("error" in browser) {
    const message = browser.error ?? "No se pudo activar push";
    return {
      error: message,
      denied: message.includes("denegado"),
    };
  }

  const result = await subscribeChoferPush(browser.subscription);
  if ("error" in result && result.error) {
    return { error: result.error };
  }

  markPushSubscribedLocal();
  return { ok: true };
}

export async function shouldShowChoferPushPrompt(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const state = await getChoferPushUiState();
  if (state === "unsupported" || state === "not_configured" || state === "denied") {
    return false;
  }
  if (state === "active") return false;
  if (localStorage.getItem(CHOFER_PUSH_DISMISS_KEY) === "1") return false;
  return state === "inactive";
}
