/** Avisos que muestra /login al volver de otro flujo de acceso. */
export type LoginAviso = "password_actualizada" | "cuenta_creada";

export const LOGIN_AVISO_TEXTO: Record<LoginAviso, string> = {
  password_actualizada: "Listo, cambiaste tu contraseña. Ingresá con la nueva.",
  cuenta_creada: "Tu cuenta está lista. Ingresá con tu contraseña.",
};

export function parseLoginAviso(value: string | null | undefined) {
  return value === "password_actualizada" || value === "cuenta_creada"
    ? value
    : null;
}

/** /login con aviso y usuario precargado (fallback si el auto-login falla). */
export function loginUrlConAviso(aviso: LoginAviso, usuario?: string | null) {
  const params = new URLSearchParams({ aviso });
  if (usuario?.trim()) params.set("usuario", usuario.trim());
  return `/login?${params.toString()}`;
}
