import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { Rol } from "@/generated/prisma/client";

export function isAdminPanelRole(rol: Rol) {
  return rol === "ADMIN" || rol === "SUPERVISOR";
}

export async function requireAdminPanel() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isAdminPanelRole(session.user.rol)) redirect("/chofer");
  return session;
}

export async function requireAdminWrite() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.rol !== "ADMIN") redirect("/admin");
  return session;
}

export async function requireAdminWriteAction() {
  const session = await auth();
  if (!session?.user || session.user.rol !== "ADMIN") {
    throw new Error("No autorizado");
  }
  if (!session.user.logisticaId) {
    throw new Error("No autorizado");
  }
  return session;
}
