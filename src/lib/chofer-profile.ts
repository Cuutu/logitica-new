import "server-only";

import { prisma } from "@/lib/prisma";
import { canOperateAsDriver, isAdminDriverUser } from "@/lib/capabilities";
import type { Rol } from "@/generated/prisma/client";

export type AuthorizedChofer = {
  choferId: string;
  logisticaId: string;
  activo: boolean;
  userId: string;
  userRol: Rol;
};

/**
 * Resuelve el perfil Chofer autorizado desde el usuario de sesión.
 * Nunca confiar en un choferId enviado por el cliente.
 */
export async function resolveAuthorizedChofer(input: {
  userId: string;
}): Promise<AuthorizedChofer | { error: string; code: string }> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      rol: true,
      activo: true,
      logisticaId: true,
      chofer: {
        select: {
          id: true,
          logisticaId: true,
          activo: true,
          userId: true,
        },
      },
    },
  });

  if (!user || !user.activo) {
    return { error: "Sesión inválida", code: "SESSION_INVALID" };
  }

  if (!user.logisticaId) {
    return { error: "Sin logística", code: "NO_LOGISTICA" };
  }

  if (!user.chofer) {
    return { error: "Sin perfil de chofer", code: "NO_CHOFER_PROFILE" };
  }

  if (user.chofer.logisticaId !== user.logisticaId) {
    return { error: "Perfil de otra logística", code: "LOGISTICA_MISMATCH" };
  }

  if (
    !canOperateAsDriver({
      rol: user.rol,
      choferId: user.chofer.id,
      logisticaId: user.logisticaId,
    })
  ) {
    return { error: "No autorizado", code: "FORBIDDEN" };
  }

  if (!user.chofer.activo) {
    return {
      error: "Tu perfil de chofer está desactivado.",
      code: "CHOFER_INACTIVE",
    };
  }

  return {
    choferId: user.chofer.id,
    logisticaId: user.chofer.logisticaId,
    activo: user.chofer.activo,
    userId: user.id,
    userRol: user.rol,
  };
}

/**
 * Choferes de la logística que se pueden vincular al admin actual
 * (perfil de un usuario CHOFER, no de otro admin).
 * No se listan por coincidencia de email — selección explícita.
 */
export async function listLinkableChoferes(input: {
  logisticaId: string;
  excludeUserId: string;
}) {
  return prisma.chofer.findMany({
    where: {
      logisticaId: input.logisticaId,
      userId: { not: input.excludeUserId },
      user: { rol: "CHOFER", logisticaId: input.logisticaId },
    },
    select: {
      id: true,
      telefono: true,
      activo: true,
      user: { select: { id: true, nombre: true, email: true, rol: true } },
    },
    orderBy: { user: { nombre: "asc" } },
  });
}

export { isAdminDriverUser };
export { validateChoferProfileFields } from "@/lib/chofer-profile-fields";
