import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import { isLogisticaOperativa } from "@/lib/logistica-access";
import { findUserByLoginIdentifier } from "@/lib/portal-login.server";
import {
  marcaPassword,
  sesionVigenteSegunPassword,
} from "@/lib/password-change";
import type { Rol } from "@/generated/prisma/client";

declare module "next-auth" {
  interface User {
    rol: Rol;
    nombre: string;
    choferId?: string;
    clienteId?: string;
    logisticaId?: string;
    logisticaNombre?: string;
    logisticaActiva?: boolean;
    logisticaLogoUrl?: string;
    logisticaColorPrimary?: string;
    userActivo?: boolean;
    /** Marca de la contraseña con la que se inició sesión (ver password-change). */
    pwdAt?: number | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      nombre: string;
      rol: Rol;
      choferId?: string;
      clienteId?: string;
      logisticaId?: string;
      logisticaNombre?: string;
      logisticaActiva?: boolean;
      logisticaLogoUrl?: string;
      logisticaColorPrimary?: string;
      userActivo?: boolean;
      sesionMotivo?: "password";
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    rol: Rol;
    nombre: string;
    choferId?: string;
    clienteId?: string;
    logisticaId?: string;
    logisticaNombre?: string;
    logisticaActiva?: boolean;
    logisticaLogoUrl?: string;
    logisticaColorPrimary?: string;
    userActivo?: boolean;
    pwdAt?: number | null;
    /** Por qué se cortó la sesión, para el mensaje del login. */
    sesionMotivo?: "password";
  }
}

function resolveLogisticaFromUser(user: {
  logisticaId: string | null;
  logistica: {
    id: string;
    nombre: string;
    activa: boolean;
    logoUrl: string | null;
    colorPrimary: string | null;
  } | null;
  cliente: {
    logisticaId: string;
    logistica: {
      id: string;
      nombre: string;
      activa: boolean;
      logoUrl: string | null;
      colorPrimary: string | null;
    };
  } | null;
}) {
  const logistica = user.logistica ?? user.cliente?.logistica ?? null;
  return {
    logisticaId: user.logisticaId ?? user.cliente?.logisticaId ?? undefined,
    logisticaNombre: logistica?.nombre,
    logisticaActiva: logistica ? logistica.activa : undefined,
    logisticaLogoUrl: logistica?.logoUrl ?? undefined,
    logisticaColorPrimary: logistica?.colorPrimary ?? undefined,
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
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
        token.pwdAt = user.pwdAt ?? null;
        token.sesionMotivo = undefined;
        return token;
      }

      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          include: {
            logistica: true,
            chofer: true,
            cliente: { include: { logistica: true } },
          },
        });

        if (!dbUser || !dbUser.activo) {
          token.userActivo = false;
          return token;
        }

        // Contraseña cambiada después de emitir este token: sesión cerrada.
        if (!sesionVigenteSegunPassword(token.pwdAt, dbUser.passwordChangedAt)) {
          token.userActivo = false;
          token.sesionMotivo = "password";
          return token;
        }

        token.userActivo = true;
        token.rol = dbUser.rol;
        token.choferId = dbUser.chofer?.id;
        token.clienteId = dbUser.clienteId ?? undefined;

        if (dbUser.rol !== "SUPERADMIN") {
          const ctx = resolveLogisticaFromUser(dbUser);
          token.logisticaId = ctx.logisticaId;
          token.logisticaNombre = ctx.logisticaNombre;
          token.logisticaActiva = ctx.logisticaActiva;
          token.logisticaLogoUrl = ctx.logisticaLogoUrl;
          token.logisticaColorPrimary = ctx.logisticaColorPrimary;
        }
      }

      return token;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email o usuario", type: "text" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        const identifier = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;

        if (!identifier || !password) return null;

        const user = await findUserByLoginIdentifier(identifier);

        if (!user) return null;

        if (!user.activo) return null;

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return null;

        if (user.rol === "CLIENTE" && !user.clienteId) return null;

        if (
          user.rol !== "SUPERADMIN" &&
          user.rol !== "CLIENTE" &&
          !user.logisticaId
        ) {
          return null;
        }

        const ctx = resolveLogisticaFromUser(user);

        if (user.rol === "CLIENTE" && !ctx.logisticaId) return null;

        if (
          user.rol !== "SUPERADMIN" &&
          !isLogisticaOperativa(ctx.logisticaActiva)
        ) {
          return null;
        }

        const loginAt = new Date();
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: loginAt },
        });

        if (user.rol === "ADMIN" && ctx.logisticaId) {
          const { scheduleOnboardingReconcile } = await import(
            "@/lib/onboarding/reconcile"
          );
          scheduleOnboardingReconcile(ctx.logisticaId);
        }

        return {
          id: user.id,
          email: user.email,
          nombre: user.nombre,
          rol: user.rol,
          choferId: user.chofer?.id,
          clienteId: user.clienteId ?? undefined,
          logisticaId: ctx.logisticaId,
          logisticaNombre: ctx.logisticaNombre,
          logisticaActiva: ctx.logisticaActiva,
          logisticaLogoUrl: ctx.logisticaLogoUrl,
          logisticaColorPrimary: ctx.logisticaColorPrimary,
          userActivo: true,
          pwdAt: marcaPassword(user.passwordChangedAt),
        };
      },
    }),
  ],
});
