"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { choferWhereLogistica } from "@/lib/tenant";
import { anularChoferInvitacion } from "@/lib/chofer-invitacion";
import {
  RESET_TTL_ADMIN_MS,
  createPasswordResetToken,
} from "@/lib/password-reset";

export type LinkCambioPasswordResult =
  | { error: string }
  | { success: true; url: string; expiresAt: string };

/**
 * Link para que un chofer elija una contraseña nueva (muchos no tienen email
 * real). Vence en 24 h, un solo uso, y anula los links pendientes anteriores.
 */
export async function generarLinkCambioPasswordChofer(
  choferId: string,
): Promise<LinkCambioPasswordResult> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const chofer = await prisma.chofer.findFirst({
    where: { id: choferId, ...choferWhereLogistica(logisticaId) },
    select: {
      id: true,
      user: {
        select: {
          id: true,
          nombre: true,
          rol: true,
          activo: true,
          logisticaId: true,
        },
      },
    },
  });
  if (!chofer || chofer.user.logisticaId !== logisticaId) {
    return { error: "Chofer no encontrado" };
  }
  // Solo cuentas de chofer: no sirve para tomar la cuenta de otro admin o
  // supervisor que también maneja.
  if (chofer.user.rol !== "CHOFER") {
    return {
      error:
        "Esta cuenta también es del panel. Para cambiar su contraseña usá “¿Olvidaste tu contraseña?” en el login.",
    };
  }
  if (!chofer.user.activo) {
    return { error: "El usuario del chofer está desactivado" };
  }

  const { url, expiresAt } = await createPasswordResetToken({
    userId: chofer.user.id,
    creadoPorId: session.user.id,
    ttlMs: RESET_TTL_ADMIN_MS,
    anularPendientes: true,
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "PasswordResetToken",
    entidadId: chofer.id,
    detalle: `Link para cambiar la contraseña — ${chofer.user.nombre}`,
  });

  return { success: true, url, expiresAt: expiresAt.toISOString() };
}

export async function anularInvitacionChofer(
  invitacionId: string,
): Promise<{ error: string } | { success: true }> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const inv = await prisma.choferInvitacion.findFirst({
    where: { id: invitacionId, logisticaId },
    select: { id: true, nombre: true },
  });
  if (!inv) return { error: "Invitación no encontrada" };

  const result = await anularChoferInvitacion({ logisticaId, invitacionId });
  if ("error" in result) return result;

  await logAudit({
    userId: session.user.id,
    accion: "ANULAR",
    entidad: "ChoferInvitacion",
    entidadId: inv.id,
    detalle: `Invitación de chofer anulada — ${inv.nombre}`,
  });

  revalidatePath("/admin/choferes");
  return { success: true };
}
