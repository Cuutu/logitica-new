import { prisma } from "@/lib/prisma";
import { clienteWhereLogistica, envioWhereLogistica } from "@/lib/tenant";

const DEFAULT_TARIFA = 500;

function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

export type LiquidacionClientePreview = {
  clienteId: string;
  clienteNombre: string;
  entregas: number;
  fallidos: number;
  tarifaUnit: number;
  total: number;
};

export async function previewLiquidacionCliente(input: {
  clienteId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
}): Promise<LiquidacionClientePreview | { error: string }> {
  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(input.logisticaId) },
    select: { id: true, nombre: true, tarifaPorEnvio: true },
  });

  if (!cliente) return { error: "Cliente no encontrado" };

  const tarifaUnit = toNum(cliente.tarifaPorEnvio) || DEFAULT_TARIFA;

  const envios = await prisma.envio.findMany({
    where: {
      clienteId: input.clienteId,
      ...envioWhereLogistica(input.logisticaId),
      updatedAt: { gte: input.periodoDesde, lte: input.periodoHasta },
      estado: { in: ["ENTREGADO", "FALLIDO"] },
    },
    select: { estado: true },
  });

  const entregas = envios.filter((e) => e.estado === "ENTREGADO").length;
  const fallidos = envios.filter((e) => e.estado === "FALLIDO").length;
  const total = entregas * tarifaUnit;

  return {
    clienteId: cliente.id,
    clienteNombre: cliente.nombre,
    entregas,
    fallidos,
    tarifaUnit,
    total,
  };
}

export async function createLiquidacionCliente(input: {
  clienteId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
  notas?: string;
}) {
  const preview = await previewLiquidacionCliente(input);
  if ("error" in preview) return preview;

  if (preview.entregas === 0 && preview.fallidos === 0) {
    return { error: "Sin envíos cerrados en el período" };
  }

  const overlap = await prisma.liquidacionCliente.findFirst({
    where: {
      clienteId: input.clienteId,
      estado: { not: "PAGADA" },
      periodoDesde: { lte: input.periodoHasta },
      periodoHasta: { gte: input.periodoDesde },
    },
  });

  if (overlap) {
    return { error: "Ya existe liquidación abierta que solapa este período" };
  }

  const liquidacion = await prisma.liquidacionCliente.create({
    data: {
      clienteId: input.clienteId,
      periodoDesde: input.periodoDesde,
      periodoHasta: input.periodoHasta,
      total: preview.total,
      entregas: preview.entregas,
      fallidos: preview.fallidos,
      tarifaUnit: preview.tarifaUnit,
      notas: input.notas?.trim() || null,
    },
  });

  return { liquidacionId: liquidacion.id, total: preview.total };
}
