import { NextResponse, type NextRequest } from "next/server";
import {
  esCookieDeSesion,
  loginTrasCierrePath,
  parseMotivoSesionCerrada,
} from "@/lib/cerrar-sesion";

/**
 * Cierra una sesión que ya no vale (contraseña cambiada, usuario o logística
 * desactivados) y lleva al login con el motivo, sin pasar por la pantalla de
 * confirmación en inglés de Auth.js. Solo borra cookies de este navegador.
 */
export function GET(request: NextRequest) {
  const motivo = parseMotivoSesionCerrada(
    request.nextUrl.searchParams.get("reason"),
  );
  const response = NextResponse.redirect(
    new URL(loginTrasCierrePath(motivo), request.nextUrl.origin),
  );
  response.headers.set("Cache-Control", "no-store");

  for (const { name } of request.cookies.getAll()) {
    if (!esCookieDeSesion(name)) continue;
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: name.startsWith("__Secure-") || request.nextUrl.protocol === "https:",
    });
  }

  return response;
}
