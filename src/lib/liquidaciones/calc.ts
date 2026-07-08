import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";

export type LiquidacionPreview = {
  choferId: string;
  choferNombre: string;
  entregas: number;
  fallidos: number;
  rutas: number;
  total: number;
  montoPorEntrega: number;
  montoPorRuta: number;
  lineas: {
    rutaId: string;
    fecha: Date;
    entregas: number;
    fallidos: number;
    monto: number;
  }[];
};

function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

export async function previewLiquidacion(input: {
  choferId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
}): Promise<LiquidacionPreview | { error: string }> {
  const chofer = await prisma.chofer.findFirst({
    where: { id: input.choferId, ...choferWhereLogistica(input.logisticaId) },
    include: { user: { select: { nombre: true } }, tarifa: true },
  });

  if (!chofer) return { error: "Chofer no encontrado" };

  const tarifa = chofer.tarifa;
  if (!tarifa) {
    return { error: "Configurá tarifa del chofer antes de liquidar" };
  }

  const montoPorEntrega = toNum(tarifa.montoPorEntrega);
  const montoPorRuta = toNum(tarifa.montoPorRuta);

  const rutas = await prisma.ruta.findMany({
    where: {
      choferId: input.choferId,
      ...rutaWhereLogistica(input.logisticaId),
      fecha: {
        gte: input.periodoDesde,
        lte: input.periodoHasta,
      },
    },
    include: { envios: { select: { estado: true } } },
    orderBy: { fecha: "asc" },
  });

  const lineas = rutas.map((r) => {
    const entregas = r.envios.filter((e) => e.estado === "ENTREGADO").length;
    const fallidos = r.envios.filter((e) => e.estado === "FALLIDO").length;
    const monto = entregas * montoPorEntrega + montoPorRuta;
    return {
      rutaId: r.id,
      fecha: r.fecha,
      entregas,
      fallidos,
      monto,
    };
  });

  const entregas = lineas.reduce((a, l) => a + l.entregas, 0);
  const fallidos = lineas.reduce((a, l) => a + l.fallidos, 0);
  const total = lineas.reduce((a, l) => a + l.monto, 0);

  return {
    choferId: chofer.id,
    choferNombre: chofer.user.nombre,
    entregas,
    fallidos,
    rutas: rutas.length,
    total,
    montoPorEntrega,
    montoPorRuta,
    lineas,
  };
}

export async function createLiquidacion(input: {
  choferId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
  notas?: string;
}) {
  const preview = await previewLiquidacion(input);
  if ("error" in preview) return preview;

  if (preview.rutas === 0) {
    return { error: "Sin rutas en el período seleccionado" };
  }

  const overlap = await prisma.liquidacion.findFirst({
    where: {
      choferId: input.choferId,
      estado: { not: "PAGADA" },
      periodoDesde: { lte: input.periodoHasta },
      periodoHasta: { gte: input.periodoDesde },
    },
  });

  if (overlap) {
    return {
      error: "Ya existe liquidación abierta/cerrada que solapa este período",
    };
  }

  const liquidacion = await prisma.liquidacion.create({
    data: {
      choferId: input.choferId,
      periodoDesde: input.periodoDesde,
      periodoHasta: input.periodoHasta,
      total: preview.total,
      entregas: preview.entregas,
      fallidos: preview.fallidos,
      rutas: preview.rutas,
      notas: input.notas?.trim() || null,
      lineas: {
        create: preview.lineas.map((l) => ({
          rutaId: l.rutaId,
          entregas: l.entregas,
          fallidos: l.fallidos,
          monto: l.monto,
        })),
      },
    },
  });

  return { liquidacionId: liquidacion.id, total: preview.total };
}

export function formatMoney(n: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}
