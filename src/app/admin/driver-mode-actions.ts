"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { setAppMode, clearAppMode, getAppMode } from "@/lib/app-mode";
import {
  canManageLogistica,
  canOperateAsDriver,
} from "@/lib/capabilities";
import {
  listLinkableChoferes,
  resolveAuthorizedChofer,
} from "@/lib/chofer-profile";
import { validateChoferProfileFields } from "@/lib/chofer-profile-fields";
import { prisma } from "@/lib/prisma";

async function requireManageSession() {
  const session = await auth();
  if (!session?.user || !canManageLogistica(session.user)) {
    throw new Error("No autorizado");
  }
  return session;
}

export async function getDriverModeBootstrapAction() {
  const session = await auth();
  if (!session?.user || !canManageLogistica(session.user)) {
    return { error: "No autorizado" as const };
  }

  const logisticaId = session.user.logisticaId!;
  const existing = await prisma.chofer.findUnique({
    where: { userId: session.user.id },
    select: { id: true, activo: true, telefono: true },
  });

  const linkable = existing
    ? []
    : await listLinkableChoferes({
        logisticaId,
        excludeUserId: session.user.id,
      });

  return {
    hasProfile: !!existing,
    profileActive: existing?.activo ?? false,
    telefono: existing?.telefono ?? "",
    nombre: session.user.nombre,
    email: session.user.email,
    linkable: linkable.map((c) => ({
      id: c.id,
      nombre: c.user.nombre,
      email: c.user.email,
      telefono: c.telefono,
      activo: c.activo,
    })),
  };
}

export async function activateOwnChoferProfileAction(input: {
  nombre: string;
  telefono?: string;
}) {
  const session = await requireManageSession();
  const logisticaId = session.user.logisticaId!;

  const fields = validateChoferProfileFields(input);
  if ("error" in fields) return fields;

  const already = await prisma.chofer.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (already) {
    return { error: "Ya tenés un perfil de chofer vinculado" as const };
  }

  // No vincular por email: solo crear perfil nuevo sobre ESTE usuario.
  const chofer = await prisma.chofer.create({
    data: {
      logisticaId,
      userId: session.user.id,
      telefono: fields.telefono,
      activo: true,
    },
  });

  if (session.user.nombre !== fields.nombre) {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { nombre: fields.nombre },
    });
  }

  await logAudit({
    userId: session.user.id,
    logisticaId,
    accion: "ACTIVAR_PERFIL_CHOFER",
    entidad: "Chofer",
    entidadId: chofer.id,
    detalle: fields.nombre,
  });

  await setAppMode("CHOFER");
  revalidatePath("/", "layout");
  redirect("/chofer");
}

export async function linkExistingChoferProfileAction(input: {
  choferId: string;
  confirmed: boolean;
}) {
  const session = await requireManageSession();
  const logisticaId = session.user.logisticaId!;

  if (!input.confirmed) {
    return { error: "Confirmá la vinculación" as const };
  }

  const already = await prisma.chofer.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (already) {
    return { error: "Ya tenés un perfil de chofer vinculado" as const };
  }

  const chofer = await prisma.chofer.findFirst({
    where: {
      id: input.choferId,
      logisticaId,
      user: { rol: "CHOFER", logisticaId },
    },
    include: {
      user: { select: { id: true, nombre: true, email: true, rol: true } },
    },
  });

  if (!chofer) {
    return {
      error: "Perfil no disponible o pertenece a otra logística" as const,
    };
  }

  if (chofer.userId === session.user.id) {
    return { error: "Ese perfil ya está vinculado a tu cuenta" as const };
  }

  const oldUserId = chofer.userId;

  await prisma.$transaction(async (tx) => {
    await tx.chofer.update({
      where: { id: chofer.id },
      data: { userId: session.user.id },
    });
    // El login CHOFER anterior pierde el perfil; se desactiva para no dejar
    // una cuenta chofer huérfana operativa.
    await tx.user.update({
      where: { id: oldUserId },
      data: { activo: false },
    });
  });

  await logAudit({
    userId: session.user.id,
    logisticaId,
    accion: "VINCULAR_PERFIL_CHOFER",
    entidad: "Chofer",
    entidadId: chofer.id,
    detalle: `Desde ${chofer.user.nombre} (${chofer.user.email})`,
  });

  await setAppMode("CHOFER");
  revalidatePath("/", "layout");
  redirect("/chofer");
}

export async function switchToChoferModeAction() {
  const session = await requireManageSession();

  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });
  if ("error" in resolved) {
    if (resolved.code === "NO_CHOFER_PROFILE") {
      return { needsActivation: true as const };
    }
    if (resolved.code === "CHOFER_INACTIVE") {
      return { error: resolved.error };
    }
    return { error: resolved.error };
  }

  await setAppMode("CHOFER");
  await logAudit({
    userId: session.user.id,
    logisticaId: resolved.logisticaId,
    accion: "MODO_CHOFER",
    entidad: "Chofer",
    entidadId: resolved.choferId,
  });

  revalidatePath("/", "layout");
  redirect("/chofer");
}

export async function switchToGestionModeAction() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("No autorizado");
  }

  if (!canManageLogistica(session.user)) {
    // Perdió permisos de gestión: limpiar modo y quedarse en chofer.
    await clearAppMode();
    redirect("/chofer");
  }

  const mode = await getAppMode();
  await setAppMode("GESTION");

  if (mode === "CHOFER" && session.user.choferId) {
    await logAudit({
      userId: session.user.id,
      logisticaId: session.user.logisticaId,
      accion: "MODO_GESTION",
      entidad: "Chofer",
      entidadId: session.user.choferId,
    });
  }

  revalidatePath("/", "layout");
  redirect("/admin/inicio");
}

/** Info para UI del shell admin (sin side effects). */
export async function getAppModeStatusAction() {
  const session = await auth();
  if (!session?.user) return null;

  const mode = await getAppMode();
  return {
    mode,
    canManage: canManageLogistica(session.user),
    canDrive: canOperateAsDriver(session.user),
    hasChoferId: !!session.user.choferId,
  };
}
