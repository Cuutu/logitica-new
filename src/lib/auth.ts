import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import type { Rol } from "@/generated/prisma/client";

declare module "next-auth" {
  interface User {
    rol: Rol;
    nombre: string;
    choferId?: string;
    clienteId?: string;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      nombre: string;
      rol: Rol;
      choferId?: string;
      clienteId?: string;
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
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;

        if (!email || !password) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          include: { chofer: true, cliente: true },
        });

        if (!user) return null;

        if (!user.activo) return null;

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) return null;

        if (user.rol === "CLIENTE" && !user.clienteId) return null;

        return {
          id: user.id,
          email: user.email,
          nombre: user.nombre,
          rol: user.rol,
          choferId: user.chofer?.id,
          clienteId: user.clienteId ?? undefined,
        };
      },
    }),
  ],
});
