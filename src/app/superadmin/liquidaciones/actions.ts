"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { requireSuperAdminAction } from "@/lib/tenant";
import {
  createLiquidacionPlatform,
  previewLiquidacionPlatform,
  transitionLiquidacionPlatform,
} from "@/lib/superadmin/platform-liquidacion";
import type { PlatformEstado } from "@/lib/superadmin/platform-billing";

function revalidateLiquidacionesPlatform(id?: string) {
  revalidatePath("/superadmin/liquidaciones");
  revalidatePath("/superadmin/logisticas");
  revalidatePath("/superadmin/auditoria");
  if (id) revalidatePath(`/superadmin/liquidaciones/${id}`);
}

export async function previewLiquidacionPlatformAction(input: {
  logisticaId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
}) {
  await requireSuperAdminAction();
  const result = await previewLiquidacionPlatform(input);
  if ("error" in result) return result;

  return {
    logistica: result.logistica,
    periodoDesdeKey: result.periodoDesdeKey,
    periodoHastaKey: result.periodoHastaKey,
    cantidadEnvios: result.cantidadEnvios,
    precioUnitarioNumber: result.precioUnitarioNumber,
    importeTotalNumber: result.importeTotalNumber,
    items: result.items.map((it) => ({
      envioId: it.envioId,
      codigo: it.codigo,
      destinatario: it.destinatario,
      entregadoAt: it.entregadoAt.toISOString(),
    })),
  };
}

export async function createLiquidacionPlatformAction(input: {
  logisticaId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
}) {
  const session = await requireSuperAdminAction();
  // Totales no se aceptan del cliente — se recalculan en servidor.
  const result = await createLiquidacionPlatform({
    logisticaId: input.logisticaId,
    periodoDesdeKey: input.periodoDesdeKey,
    periodoHastaKey: input.periodoHastaKey,
  });
  if ("error" in result) return result;

  await logAudit({
    userId: session.user.id,
    logisticaId: input.logisticaId,
    accion: "CREAR_LIQUIDACION_PLATFORM",
    entidad: "LiquidacionPlatform",
    entidadId: result.id,
    detalle: `${input.periodoDesdeKey} → ${input.periodoHastaKey}`,
  });

  revalidateLiquidacionesPlatform(result.id);
  return { success: true as const, id: result.id };
}

export async function transitionLiquidacionPlatformAction(input: {
  id: string;
  to: PlatformEstado;
}) {
  const session = await requireSuperAdminAction();
  if (!["EMITIDA", "PAGADA", "ANULADA"].includes(input.to)) {
    return { error: "Estado destino inválido" };
  }
  const result = await transitionLiquidacionPlatform({
    id: input.id,
    to: input.to,
  });
  if ("error" in result) return result;

  const { prisma } = await import("@/lib/prisma");
  const liq = await prisma.liquidacionPlatform.findUnique({
    where: { id: input.id },
    select: { logisticaId: true, estado: true },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: liq?.logisticaId ?? null,
    accion: `LIQUIDACION_PLATFORM_${input.to}`,
    entidad: "LiquidacionPlatform",
    entidadId: input.id,
    detalle: liq ? `estado → ${liq.estado}` : undefined,
  });

  revalidateLiquidacionesPlatform(input.id);
  return { success: true as const };
}
