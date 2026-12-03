"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { requireSuperAdminAction } from "@/lib/tenant";
import {
  reconcileLogisticaOnboarding,
  updateOnboardingComercial,
} from "@/lib/onboarding/reconcile";
import type {
  CanalIngresoEsperado,
  OnboardingAccionEstado,
} from "@/generated/prisma/client";

export async function reconcileOnboardingAction(logisticaId: string) {
  await requireSuperAdminAction();
  const result = await reconcileLogisticaOnboarding(logisticaId);
  revalidatePath("/superadmin/onboarding");
  revalidatePath(`/superadmin/onboarding/${logisticaId}`);
  return result;
}

export async function updateOnboardingComercialAction(input: {
  logisticaId: string;
  volumenMensualEstimado?: number | null;
  canalIngresoEsperado?: CanalIngresoEsperado | "" | null;
  responsableComercialUserId?: string | "" | null;
  proximaAccion?: string | null;
}) {
  const session = await requireSuperAdminAction();

  await updateOnboardingComercial(input.logisticaId, {
    volumenMensualEstimado:
      input.volumenMensualEstimado === undefined
        ? undefined
        : input.volumenMensualEstimado,
    canalIngresoEsperado:
      input.canalIngresoEsperado === "" || input.canalIngresoEsperado == null
        ? null
        : input.canalIngresoEsperado,
    responsableComercialUserId:
      input.responsableComercialUserId === "" ||
      input.responsableComercialUserId == null
        ? null
        : input.responsableComercialUserId,
    proximaAccion: input.proximaAccion,
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: input.logisticaId,
    accion: "ONBOARDING_COMERCIAL",
    entidad: "LogisticaOnboarding",
    entidadId: input.logisticaId,
    detalle: "Actualización datos comerciales onboarding",
  });

  revalidatePath("/superadmin/onboarding");
  revalidatePath(`/superadmin/onboarding/${input.logisticaId}`);
  return { success: true };
}

export async function updateOnboardingAccionEstado(input: {
  accionId: string;
  estado: Extract<
    OnboardingAccionEstado,
    "RESUELTA" | "DESCARTADA" | "CONTACTADA" | "PENDIENTE"
  >;
  notas?: string;
}) {
  const session = await requireSuperAdminAction();

  const accion = await prisma.onboardingAccion.findUnique({
    where: { id: input.accionId },
    include: { onboarding: { select: { logisticaId: true } } },
  });
  if (!accion) return { error: "Acción no encontrada" };

  const now = new Date();
  await prisma.onboardingAccion.update({
    where: { id: input.accionId },
    data: {
      estado: input.estado,
      notas: input.notas?.trim() || accion.notas,
      resueltoPorId: session.user.id,
      resueltaAt: input.estado === "RESUELTA" ? now : accion.resueltaAt,
      descartadaAt: input.estado === "DESCARTADA" ? now : accion.descartadaAt,
      contactadaAt: input.estado === "CONTACTADA" ? now : accion.contactadaAt,
    },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: accion.onboarding.logisticaId,
    accion: `ONBOARDING_ACCION_${input.estado}`,
    entidad: "OnboardingAccion",
    entidadId: accion.id,
    detalle: accion.regla,
  });

  revalidatePath("/superadmin/onboarding");
  revalidatePath(
    `/superadmin/onboarding/${accion.onboarding.logisticaId}`,
  );
  return { success: true };
}

export async function setProximaAccionOnboarding(input: {
  logisticaId: string;
  proximaAccion: string;
}) {
  const session = await requireSuperAdminAction();
  await updateOnboardingComercial(input.logisticaId, {
    proximaAccion: input.proximaAccion.trim() || null,
  });
  await logAudit({
    userId: session.user.id,
    logisticaId: input.logisticaId,
    accion: "ONBOARDING_PROXIMA_ACCION",
    entidad: "LogisticaOnboarding",
    entidadId: input.logisticaId,
    detalle: input.proximaAccion.trim().slice(0, 200),
  });
  revalidatePath(`/superadmin/onboarding/${input.logisticaId}`);
  return { success: true };
}
