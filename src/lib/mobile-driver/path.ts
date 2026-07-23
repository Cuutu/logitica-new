export function isMobileApiPath(pathname: string) {
  return pathname === "/api/mobile/v1" || pathname.startsWith("/api/mobile/v1/");
}
