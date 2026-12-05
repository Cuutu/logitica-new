export const MOTIVOS_SESION_CERRADA = [
  "password_cambiada",
  "session_invalid",
  "logistica_inactiva",
] as const;

export type MotivoSesionCerrada = (typeof MOTIVOS_SESION_CERRADA)[number];

/** Ruta propia que borra la sesión y vuelve al login (sin la pantalla de Auth.js). */
export const CERRAR_SESION_PATH = "/api/auth/salir";

export function cerrarSesionPath(motivo: MotivoSesionCerrada) {
  return `${CERRAR_SESION_PATH}?reason=${motivo}`;
}

export function parseMotivoSesionCerrada(
  value: string | null | undefined,
): MotivoSesionCerrada {
  return (MOTIVOS_SESION_CERRADA as readonly string[]).includes(value ?? "")
    ? (value as MotivoSesionCerrada)
    : "session_invalid";
}

export function loginTrasCierrePath(motivo: MotivoSesionCerrada) {
  return `/login?relogin=1&reason=${motivo}`;
}

/** Cookies de sesión de Auth.js (incluye las partidas en .0, .1, …). */
export function esCookieDeSesion(nombre: string) {
  return /^(__Secure-)?(authjs|next-auth)\.session-token(\.\d+)?$/.test(nombre);
}
