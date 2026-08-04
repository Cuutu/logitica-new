import type { Rol } from "@/generated/prisma/client";

/** Roles que operan el panel de gestión de una logística. */
export function canManageLogistica(user: {
  rol: Rol;
  logisticaId?: string | null;
}): boolean {
  return (
    (user.rol === "ADMIN" || user.rol === "SUPERVISOR") && !!user.logisticaId
  );
}

/**
 * Puede operar la app de chofer: rol CHOFER clásico, o admin/supervisor
 * con perfil Chofer vinculado (choferId en sesión / DB).
 * El modo UI (cookie) NO autoriza: solo navega.
 */
export function canOperateAsDriver(user: {
  rol: Rol;
  choferId?: string | null;
  logisticaId?: string | null;
}): boolean {
  if (!user.choferId || !user.logisticaId) return false;
  if (user.rol === "CHOFER") return true;
  if (user.rol === "ADMIN" || user.rol === "SUPERVISOR") return true;
  return false;
}

export function isAdminDriverUser(user: { rol: Rol }): boolean {
  return user.rol === "ADMIN" || user.rol === "SUPERVISOR";
}

export function choferBadgeFromUserRol(
  rol: Rol | null | undefined,
): "Administrador" | "Dueño" | null {
  if (rol === "ADMIN") return "Administrador";
  if (rol === "SUPERVISOR") return "Administrador";
  return null;
}
