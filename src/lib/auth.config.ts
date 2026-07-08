import type { NextAuthConfig } from "next-auth";
import {
  hasValidTenantSession,
  homeForRol,
  signOutToLoginUrl,
} from "@/lib/auth-routes";

function redirectForRol(
  rol: string,
  logisticaId: string | null | undefined,
  exclude?: string,
) {
  const home = homeForRol(rol, logisticaId);
  if (home === exclude) {
    return homeForRol(rol, logisticaId);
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

      if (isLoggedIn && rol && !hasValidTenantSession(rol, logisticaId)) {
        if (pathname === "/login" || pathname.startsWith("/api/auth")) {
          return true;
        }
        return Response.redirect(signOutToLoginUrl(request.nextUrl));
      }

      if (isPublic) {
        if (pathname === "/login" && isLoggedIn && rol) {
          return Response.redirect(
            new URL(homeForRol(rol, logisticaId), request.nextUrl),
          );
        }
        return true;
      }

      if (!isLoggedIn) return false;

      if (pathname === "/") {
        return Response.redirect(
          new URL(homeForRol(rol!, logisticaId), request.nextUrl),
        );
      }

      if (pathname.startsWith("/superadmin") && rol !== "SUPERADMIN") {
        return Response.redirect(
          new URL(redirectForRol(rol!, logisticaId, "/superadmin"), request.nextUrl),
        );
      }

      if (
        pathname.startsWith("/admin") &&
        rol !== "ADMIN" &&
        rol !== "SUPERVISOR"
      ) {
        return Response.redirect(
          new URL(redirectForRol(rol!, logisticaId, "/admin"), request.nextUrl),
        );
      }

      if (pathname.startsWith("/chofer") && rol !== "CHOFER") {
        return Response.redirect(
          new URL(redirectForRol(rol!, logisticaId, "/chofer"), request.nextUrl),
        );
      }

      if (pathname.startsWith("/cliente") && rol !== "CLIENTE") {
        return Response.redirect(
          new URL(redirectForRol(rol!, logisticaId, "/cliente"), request.nextUrl),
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
        },
      };
    },
  },
} satisfies NextAuthConfig;
