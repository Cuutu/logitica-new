export function homeForRol(
  rol: string,
  logisticaId?: string | null,
): string {
  if (rol === "SUPERADMIN") return "/superadmin";
  if (rol === "ADMIN" || rol === "SUPERVISOR") {
    return logisticaId ? "/admin" : "/login?relogin=1";
  }
  if (rol === "CLIENTE") return "/cliente";
  return "/chofer";
}

export function signOutToLoginUrl(requestUrl: URL) {
  const callback = new URL("/login", requestUrl.origin);
  callback.searchParams.set("relogin", "1");
  const signOut = new URL("/api/auth/signout", requestUrl.origin);
  signOut.searchParams.set("callbackUrl", callback.toString());
  return signOut;
}

export function needsLogisticaScope(rol: string) {
  return rol === "ADMIN" || rol === "SUPERVISOR" || rol === "CHOFER";
}

export function hasValidTenantSession(rol: string, logisticaId?: string | null) {
  if (rol === "SUPERADMIN") return true;
  if (needsLogisticaScope(rol)) return !!logisticaId;
  if (rol === "CLIENTE") return true;
  return false;
}
