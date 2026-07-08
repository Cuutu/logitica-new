"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { createLiquidacion } from "@/lib/liquidaciones/calc";
import { createLiquidacionCliente } from "@/lib/liquidaciones/cliente-calc";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
} from "@/lib/tenant";

export async function upsertTarifaChofer(input: {
  choferId: string;
  montoPorEntrega: number;
  montoPorRuta?: number;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.montoPorEntrega < 0) {
    return { error: "Datos inválidos" };
  }

  const chofer = await prisma.chofer.findFirst({
    where: { id: input.choferId, ...choferWhereLogistica(logisticaId) },
  });
  if (!chofer) return { error: "Chofer no encontrado" };

  await prisma.tarifaChofer.upsert({
    where: { choferId: input.choferId },
    create: {
      choferId: input.choferId,
      montoPorEntrega: input.montoPorEntrega,
      montoPorRuta: input.montoPorRuta ?? null,
    },
    update: {
      montoPorEntrega: input.montoPorEntrega,
      montoPorRuta: input.montoPorRuta ?? null,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "TARIFA_CHOFER",
    entidad: "Chofer",
    entidadId: input.choferId,
    detalle: `$${input.montoPorEntrega}/entrega`,
  });

  revalidatePath("/admin/liquidaciones");
  revalidatePath("/admin/choferes");
  return { success: true };
}

export async function generarLiquidacion(input: {
  choferId: string;
  periodoDesde: string;
  periodoHasta: string;
  notas?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const desde = new Date(`${input.periodoDesde}T00:00:00`);
  const hasta = new Date(`${input.periodoHasta}T23:59:59.999`);

  if (desde > hasta) {
    return { error: "Período inválido" };
  }

  const result = await createLiquidacion({
    choferId: input.choferId,
    periodoDesde: desde,
    periodoHasta: hasta,
    logisticaId,
    notas: input.notas,
  });

  if ("error" in result) return result;

  await logAudit({
    userId: session.user.id,
    accion: "GENERAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: result.liquidacionId,
    detalle: `$${result.total}`,
  });

  revalidatePath("/admin/liquidaciones");
  return { success: true, liquidacionId: result.liquidacionId };
}

export async function cerrarLiquidacion(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado !== "BORRADOR") {
    return { error: "Solo borradores se pueden cerrar" };
  }

  await prisma.liquidacion.update({
    where: { id: liquidacionId },
    data: { estado: "CERRADA", cerradaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CERRAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: liquidacionId,
  });

  revalidatePath("/admin/liquidaciones");
  return { success: true };
}

export async function marcarLiquidacionPagada(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado === "PAGADA") return { error: "Ya está pagada" };
  if (liq.estado === "BORRADOR") {
    return { error: "Cerrá la liquidación antes de marcar pagada" };
  }

  await prisma.liquidacion.update({
    where: { id: liquidacionId },
    data: { estado: "PAGADA", pagadaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "PAGAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: liquidacionId,
  });

  revalidatePath("/admin/liquidaciones");
  return { success: true };
}

export async function eliminarLiquidacionBorrador(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado !== "BORRADOR") {
    return { error: "Solo se eliminan borradores" };
  }

  await prisma.liquidacion.delete({ where: { id: liquidacionId } });
  revalidatePath("/admin/liquidaciones");
  return { success: true };
}

export async function generarLiquidacionCliente(input: {
  clienteId: string;
  periodoDesde: string;
  periodoHasta: string;
  notas?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const desde = new Date(`${input.periodoDesde}T00:00:00`);
  const hasta = new Date(`${input.periodoHasta}T23:59:59.999`);

  if (desde > hasta) return { error: "Período inválido" };

  const result = await createLiquidacionCliente({
    clienteId: input.clienteId,
    periodoDesde: desde,
    periodoHasta: hasta,
    logisticaId,
    notas: input.notas,
  });

  if ("error" in result) return result;

  await logAudit({
    userId: session.user.id,
    accion: "GENERAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: result.liquidacionId,
    detalle: `$${result.total}`,
  });

  revalidatePath("/admin/liquidaciones");
  revalidatePath("/cliente/facturacion");
  return { success: true, liquidacionId: result.liquidacionId };
}

export async function cerrarLiquidacionCliente(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacionCliente.findFirst({
    where: { id: liquidacionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado !== "BORRADOR") return { error: "Solo borradores se pueden cerrar" };

  await prisma.liquidacionCliente.update({
    where: { id: liquidacionId },
    data: { estado: "CERRADA", cerradaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CERRAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: liquidacionId,
  });

  revalidatePath("/admin/liquidaciones");
  revalidatePath("/cliente/facturacion");
  return { success: true };
}

export async function marcarLiquidacionClientePagada(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacionCliente.findFirst({
    where: { id: liquidacionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado === "PAGADA") return { error: "Ya está pagada" };
  if (liq.estado === "BORRADOR") {
    return { error: "Cerrá la liquidación antes de marcar pagada" };
  }

  await prisma.liquidacionCliente.update({
    where: { id: liquidacionId },
    data: { estado: "PAGADA", pagadaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "PAGAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: liquidacionId,
  });

  revalidatePath("/admin/liquidaciones");
  revalidatePath("/cliente/facturacion");
  return { success: true };
}
