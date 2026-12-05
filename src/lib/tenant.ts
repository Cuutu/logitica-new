import type { Prisma } from "@/generated/prisma/client";
import { authVigente } from "@/lib/auth-vigente";
import { redirect } from "next/navigation";
import { isAdminPanelRole } from "@/lib/admin-access";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  clienteWhereComercial,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant-where";

export type LogisticaScope = {
  logisticaId: string;
  logisticaNombre?: string;
};

export {
  envioWhereLogistica,
  clienteWhereLogistica,
  clienteWhereComercial,
  choferWhereLogistica,
  rutaWhereLogistica,
};

export async function requireLogisticaScope(): Promise<LogisticaScope> {
  const session = await authVigente();
  if (!session?.user) redirect("/login");

  const { logisticaId, logisticaNombre } = session.user;
  if (!logisticaId || session.user.logisticaActiva === false) {
    redirect(
      "/api/auth/signout?callbackUrl=/login?relogin=1%26reason=logistica_inactiva",
    );
  }

  return { logisticaId, logisticaNombre };
}

export async function requireLogisticaScopeAction(): Promise<LogisticaScope> {
  const session = await authVigente();
  if (!session?.user?.logisticaId || session.user.logisticaActiva === false) {
    throw new Error("No autorizado");
  }
  return {
    logisticaId: session.user.logisticaId,
    logisticaNombre: session.user.logisticaNombre,
  };
}

export async function requireAdminWithLogistica() {
  const session = await authVigente();
  if (!session?.user) redirect("/login");
  if (!isAdminPanelRole(session.user.rol)) redirect("/chofer");
  if (!session.user.logisticaId || session.user.logisticaActiva === false) {
    redirect(
      "/api/auth/signout?callbackUrl=/login?relogin=1%26reason=logistica_inactiva",
    );
  }
  return session;
}

export async function requireSuperAdmin() {
  const session = await authVigente();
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
  const session = await authVigente();
  if (!session?.user || session.user.rol !== "SUPERADMIN") {
    throw new Error("No autorizado");
  }
  return session;
}
