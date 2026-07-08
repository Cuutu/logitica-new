import type { NextAuthConfig } from "next-auth";
import {
  hasValidTenantSession,
  homeForRol,
  signOutToLoginUrl,
} from "@/lib/auth-routes";

function redirectForRol(
  rol: string,
  logisticaId: string | null | undefined,
  logisticaActiva: boolean | null | undefined,
  exclude?: string,
) {
  const home = homeForRol(rol, logisticaId, logisticaActiva);
  if (home === exclude) {
    return homeForRol(rol, logisticaId, logisticaActiva);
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

      const isPublic =
        pathname === "/login" ||
        pathname.startsWith("/seguimiento") ||
        pathname.startsWith("/api/seguimiento") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/integraciones/tiendanube/callback") ||
        pathname.startsWith("/api/integraciones/mercadolibre/callback") ||
        pathname.startsWith("/api/webhooks/tiendanube") ||
        pathname.startsWith("/api/webhooks/mercadolibre") ||
        pathname === "/manifest.webmanifest" ||
        pathname.startsWith("/icons/") ||
        pathname === "/sw.js";

      if (
        isLoggedIn &&
        rol &&
        !hasValidTenantSession(rol, logisticaId, logisticaActiva, userActivo)
      ) {
        if (pathname === "/login" || pathname.startsWith("/api/auth")) {
          return true;
        }
        const reason =
          logisticaActiva === false ? "logistica_inactiva" : "session_invalid";
        return Response.redirect(signOutToLoginUrl(request.nextUrl, reason));
      }

      if (isPublic) {
        if (pathname === "/login" && isLoggedIn && rol) {
          return Response.redirect(
            new URL(
              homeForRol(rol, logisticaId, logisticaActiva),
              request.nextUrl,
            ),
          );
        }
        return true;
      }

      if (!isLoggedIn) return false;

      if (pathname === "/") {
        return Response.redirect(
          new URL(homeForRol(rol!, logisticaId, logisticaActiva), request.nextUrl),
        );
      }

      if (pathname.startsWith("/superadmin") && rol !== "SUPERADMIN") {
        return Response.redirect(
          new URL(
            redirectForRol(rol!, logisticaId, logisticaActiva, "/superadmin"),
            request.nextUrl,
          ),
        );
      }

      if (
        pathname.startsWith("/admin") &&
        rol !== "ADMIN" &&
        rol !== "SUPERVISOR"
      ) {
        return Response.redirect(
          new URL(
            redirectForRol(rol!, logisticaId, logisticaActiva, "/admin"),
            request.nextUrl,
          ),
        );
      }

      if (pathname.startsWith("/chofer") && rol !== "CHOFER") {
        return Response.redirect(
          new URL(
            redirectForRol(rol!, logisticaId, logisticaActiva, "/chofer"),
            request.nextUrl,
          ),
        );
      }

      if (pathname.startsWith("/cliente") && rol !== "CLIENTE") {
        return Response.redirect(
          new URL(
            redirectForRol(rol!, logisticaId, logisticaActiva, "/cliente"),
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
          userActivo: token.userActivo as boolean | undefined,
        },
      };
    },
  },
} satisfies NextAuthConfig;
