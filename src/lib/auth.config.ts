import type { NextAuthConfig } from "next-auth";
import {
  hasValidTenantSession,
  homeForRol,
  isPublicAccessPath,
  signOutToLoginUrl,
} from "@/lib/auth-routes";
import { isMobileApiPath } from "@/lib/mobile-driver/path";
import { APP_MODE_COOKIE, parseAppMode } from "@/lib/app-mode-shared";

function redirectForRol(
  rol: string,
  logisticaId: string | null | undefined,
  logisticaActiva: boolean | null | undefined,
  exclude?: string,
  appMode?: string | null,
  choferId?: string | null,
) {
  const home = homeForRol(rol, logisticaId, logisticaActiva, {
    appMode: parseAppMode(appMode),
    choferId,
  });
  if (home === exclude) {
    return homeForRol(rol, logisticaId, logisticaActiva, {
      appMode: parseAppMode(appMode),
      choferId,
    });
  }
  return home;
}

export const authConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = !!auth?.user;
      const rol = auth?.user?.rol;
      const logisticaId = auth?.user?.logisticaId;
      const logisticaActiva = auth?.user?.logisticaActiva;
      const userActivo = auth?.user?.userActivo;
      const choferId = auth?.user?.choferId;
      const appMode = request.cookies.get(APP_MODE_COOKIE)?.value;
      const isMobileApi = isMobileApiPath(pathname);

      const isPublic =
        pathname === "/" ||
        isPublicAccessPath(pathname) ||
        pathname === "/privacidad" ||
        pathname === "/terminos" ||
        pathname === "/contacto" ||
        pathname === "/tiendanube" ||
        pathname === "/mercado-libre-flex" ||
        pathname === "/software-de-reparto" ||
        pathname === "/demo" ||
        pathname === "/robots.txt" ||
        pathname === "/sitemap.xml" ||
        pathname.startsWith("/ayuda") ||
        pathname.startsWith("/seguimiento") ||
        pathname.startsWith("/api/seguimiento") ||
        pathname.startsWith("/api/contacto") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/cron") ||
        pathname.startsWith("/api/integraciones/tiendanube/callback") ||
        pathname.startsWith("/api/integraciones/mercadolibre/callback") ||
        pathname.startsWith("/api/webhooks/tiendanube") ||
        pathname.startsWith("/api/webhooks/mercadolibre") ||
        isMobileApi ||
        pathname === "/manifest.webmanifest" ||
        pathname.startsWith("/icons/") ||
        pathname.startsWith("/brand/") ||
        pathname === "/sw.js" ||
        pathname === "/og.png";

      if (
        !isMobileApi &&
        isLoggedIn &&
        rol &&
        !hasValidTenantSession(rol, logisticaId, logisticaActiva, userActivo)
      ) {
        if (pathname === "/login" || pathname.startsWith("/api/auth")) {
          return true;
        }
        const reason =
          logisticaActiva === false
            ? "logistica_inactiva"
            : auth?.user?.sesionMotivo === "password"
              ? "password_cambiada"
              : "session_invalid";
        return Response.redirect(signOutToLoginUrl(request.nextUrl, reason));
      }

      if (isPublic) {
        if (
          (pathname === "/login" || pathname === "/") &&
          isLoggedIn &&
          rol
        ) {
          return Response.redirect(
            new URL(
              homeForRol(rol, logisticaId, logisticaActiva, {
                appMode: parseAppMode(appMode),
                choferId,
              }),
              request.nextUrl,
            ),
          );
        }
        return true;
      }

      if (!isLoggedIn) return false;

      if (pathname.startsWith("/superadmin") && rol !== "SUPERADMIN") {
        return Response.redirect(
          new URL(
            redirectForRol(
              rol!,
              logisticaId,
              logisticaActiva,
              "/superadmin",
              appMode,
              choferId,
            ),
            request.nextUrl,
          ),
        );
      }

      const isPanelRole = rol === "ADMIN" || rol === "SUPERVISOR";
      const mode = parseAppMode(appMode);

      if (pathname.startsWith("/admin")) {
        if (!isPanelRole) {
          return Response.redirect(
            new URL(
              redirectForRol(
                rol!,
                logisticaId,
                logisticaActiva,
                "/admin",
                appMode,
                choferId,
              ),
              request.nextUrl,
            ),
          );
        }
        // choferId puede faltar en JWT recién creado; requireChofer valida en DB.
        if (mode === "CHOFER") {
          return Response.redirect(new URL("/chofer", request.nextUrl));
        }
      }

      if (pathname.startsWith("/chofer")) {
        if (rol === "CHOFER") {
          return true;
        }
        // Modo cookie solo abre la puerta de ruta; permisos reales en requireChofer/DB.
        if (isPanelRole && mode === "CHOFER") {
          return true;
        }
        return Response.redirect(
          new URL(
            redirectForRol(
              rol!,
              logisticaId,
              logisticaActiva,
              "/chofer",
              appMode,
              choferId,
            ),
            request.nextUrl,
          ),
        );
      }

      if (pathname.startsWith("/cliente") && rol !== "CLIENTE") {
        return Response.redirect(
          new URL(
            redirectForRol(
              rol!,
              logisticaId,
              logisticaActiva,
              "/cliente",
              appMode,
              choferId,
            ),
            request.nextUrl,
          ),
        );
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.rol = user.rol;
        token.nombre = user.nombre;
        token.choferId = user.choferId;
        token.clienteId = user.clienteId;
        token.logisticaId = user.logisticaId;
        token.logisticaNombre = user.logisticaNombre;
        token.logisticaActiva = user.logisticaActiva;
        token.logisticaLogoUrl = user.logisticaLogoUrl;
        token.logisticaColorPrimary = user.logisticaColorPrimary;
        token.userActivo = user.userActivo;
      }
      return token;
    },
    async session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          id: token.id as string,
          nombre: token.nombre as string,
          rol: token.rol as
            | "SUPERADMIN"
            | "ADMIN"
            | "CHOFER"
            | "SUPERVISOR"
            | "CLIENTE",
          choferId: token.choferId as string | undefined,
          clienteId: token.clienteId as string | undefined,
          logisticaId: token.logisticaId as string | undefined,
          logisticaNombre: token.logisticaNombre as string | undefined,
          logisticaActiva: token.logisticaActiva as boolean | undefined,
          logisticaLogoUrl: token.logisticaLogoUrl as string | undefined,
          logisticaColorPrimary: token.logisticaColorPrimary as
            | string
            | undefined,
          userActivo: token.userActivo as boolean | undefined,
          sesionMotivo: token.sesionMotivo,
        },
      };
    },
  },
} satisfies NextAuthConfig;
