import type { AppMode } from "@/lib/app-mode-shared";

export function homeForRol(
  rol: string,
  logisticaId?: string | null,
  logisticaActiva?: boolean | null,
  opts?: {
    appMode?: AppMode | null;
    choferId?: string | null;
  },
) {
  if (rol === "SUPERADMIN") return "/superadmin";
  if (rol === "ADMIN" || rol === "SUPERVISOR") {
    if (!logisticaId || logisticaActiva === false) return "/login?relogin=1";
    // Tras activar perfil, JWT puede demorar en traer choferId; modo basta para home.
    if (opts?.appMode === "CHOFER") return "/chofer";
    return "/admin/inicio";
  }
  if (rol === "CLIENTE") {
    if (logisticaActiva === false) return "/login?relogin=1";
    return "/cliente";
  }
  if (logisticaActiva === false) return "/login?relogin=1";
  return "/chofer";
}

export function signOutToLoginUrl(requestUrl: URL, reason?: string) {
  const callback = new URL("/login", requestUrl.origin);
  callback.searchParams.set("relogin", "1");
  if (reason) callback.searchParams.set("reason", reason);
  const signOut = new URL("/api/auth/signout", requestUrl.origin);
  signOut.searchParams.set("callbackUrl", callback.toString());
  return signOut;
}

export function needsLogisticaScope(rol: string) {
  return rol === "ADMIN" || rol === "SUPERVISOR" || rol === "CHOFER";
}

export function hasValidTenantSession(
  rol: string,
  logisticaId?: string | null,
  logisticaActiva?: boolean | null,
  userActivo?: boolean | null,
) {
  if (userActivo === false) return false;
  if (rol === "SUPERADMIN") return true;
  if (logisticaActiva === false) return false;
  if (needsLogisticaScope(rol)) return !!logisticaId;
  if (rol === "CLIENTE") return true;
  return false;
}
