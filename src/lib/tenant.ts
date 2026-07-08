import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { isAdminPanelRole } from "@/lib/admin-access";

export type LogisticaScope = {
  logisticaId: string;
  logisticaNombre?: string;
};

export function envioWhereLogistica(
  logisticaId: string,
): Prisma.EnvioWhereInput {
  return { cliente: { logisticaId } };
}

export function clienteWhereLogistica(
  logisticaId: string,
): Prisma.ClienteWhereInput {
  return { logisticaId };
}

export function choferWhereLogistica(
  logisticaId: string,
): Prisma.ChoferWhereInput {
  return { logisticaId };
}

export function rutaWhereLogistica(
  logisticaId: string,
): Prisma.RutaWhereInput {
  return { chofer: { logisticaId } };
}

export async function requireLogisticaScope(): Promise<LogisticaScope> {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { logisticaId, logisticaNombre } = session.user;
  if (!logisticaId) {
    redirect("/api/auth/signout?callbackUrl=/login?relogin=1");
  }

  return { logisticaId, logisticaNombre };
}

export async function requireLogisticaScopeAction(): Promise<LogisticaScope> {
  const session = await auth();
  if (!session?.user?.logisticaId) {
    throw new Error("No autorizado");
  }
  return {
    logisticaId: session.user.logisticaId,
    logisticaNombre: session.user.logisticaNombre,
  };
}

export async function requireAdminWithLogistica() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isAdminPanelRole(session.user.rol)) redirect("/chofer");
  if (!session.user.logisticaId) {
    redirect("/login");
  }
  return session;
}

export async function requireSuperAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.rol !== "SUPERADMIN") {
    redirect(
      isAdminPanelRole(session.user.rol)
        ? "/admin"
        : session.user.rol === "CLIENTE"
          ? "/cliente"
          : "/chofer",
    );
  }
  return session;
}

export async function requireSuperAdminAction() {
  const session = await auth();
  if (!session?.user || session.user.rol !== "SUPERADMIN") {
    throw new Error("No autorizado");
  }
  return session;
}
