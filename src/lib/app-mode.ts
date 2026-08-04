import { cookies } from "next/headers";
import {
  APP_MODE_COOKIE,
  parseAppMode,
  type AppMode,
} from "@/lib/app-mode-shared";

export {
  APP_MODE_COOKIE,
  parseAppMode,
  type AppMode,
} from "@/lib/app-mode-shared";

export async function getAppMode(): Promise<AppMode | null> {
  const jar = await cookies();
  return parseAppMode(jar.get(APP_MODE_COOKIE)?.value);
}

export async function setAppMode(mode: AppMode) {
  const jar = await cookies();
  jar.set(APP_MODE_COOKIE, mode, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
}

export async function clearAppMode() {
  const jar = await cookies();
  jar.delete(APP_MODE_COOKIE);
}
