import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { cerrarSesionPath } from "@/lib/cerrar-sesion";

/**
 * auth() que además corta las sesiones que el callback jwt marcó como
 * vencidas (usuario desactivado o contraseña cambiada). Sin esto la página se
 * llega a renderizar una vez antes de que el middleware vea la cookie nueva.
 */
export async function authVigente() {
  const session = await auth();
  if (session?.user && session.user.userActivo === false) {
    redirect(
      cerrarSesionPath(
        session.user.sesionMotivo === "password"
          ? "password_cambiada"
          : "session_invalid",
      ),
    );
  }
  return session;
}
