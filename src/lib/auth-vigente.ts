import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type MotivoSesionCerrada = "password_cambiada" | "session_invalid";

export function signOutPathPorMotivo(motivo: MotivoSesionCerrada) {
  return `/api/auth/signout?callbackUrl=/login?relogin=1%26reason=${motivo}`;
}

/**
 * auth() que además corta las sesiones que el callback jwt marcó como
 * vencidas (usuario desactivado o contraseña cambiada). Sin esto la página se
 * llega a renderizar una vez antes de que el middleware vea la cookie nueva.
 */
export async function authVigente() {
  const session = await auth();
  if (session?.user && session.user.userActivo === false) {
    redirect(
      signOutPathPorMotivo(
        session.user.sesionMotivo === "password"
          ? "password_cambiada"
          : "session_invalid",
      ),
    );
  }
  return session;
}
