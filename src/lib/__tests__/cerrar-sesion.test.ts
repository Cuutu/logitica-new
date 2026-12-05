import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  cerrarSesionPath,
  esCookieDeSesion,
  parseMotivoSesionCerrada,
} from "@/lib/cerrar-sesion";
import { signOutToLoginUrl } from "@/lib/auth-routes";
import { GET } from "@/app/api/auth/salir/route";

describe("cerrar sesión", () => {
  it("arma la ruta propia, no la de Auth.js", () => {
    expect(cerrarSesionPath("password_cambiada")).toBe(
      "/api/auth/salir?reason=password_cambiada",
    );
    expect(
      signOutToLoginUrl(new URL("https://tukit.app/admin"), "logistica_inactiva")
        .toString(),
    ).toBe("https://tukit.app/api/auth/salir?reason=logistica_inactiva");
  });

  it("solo acepta motivos conocidos", () => {
    expect(parseMotivoSesionCerrada("password_cambiada")).toBe("password_cambiada");
    expect(parseMotivoSesionCerrada("https://otro.sitio")).toBe("session_invalid");
    expect(parseMotivoSesionCerrada(null)).toBe("session_invalid");
  });

  it("reconoce las cookies de sesión, también partidas", () => {
    expect(esCookieDeSesion("authjs.session-token")).toBe(true);
    expect(esCookieDeSesion("__Secure-authjs.session-token.1")).toBe(true);
    expect(esCookieDeSesion("authjs.csrf-token")).toBe(false);
    expect(esCookieDeSesion("app-mode")).toBe(false);
  });

  it("borra la sesión y va al login con el motivo", () => {
    const req = new NextRequest("https://tukit.app/api/auth/salir?reason=password_cambiada", {
      headers: {
        cookie: "__Secure-authjs.session-token.0=a; __Secure-authjs.session-token.1=b; otra=x",
      },
    });
    const res = GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://tukit.app/login?relogin=1&reason=password_cambiada",
    );
    const borradas = res.cookies.getAll().map((c) => [c.name, c.value, c.maxAge]);
    expect(borradas).toEqual([
      ["__Secure-authjs.session-token.0", "", 0],
      ["__Secure-authjs.session-token.1", "", 0],
    ]);
  });
});
