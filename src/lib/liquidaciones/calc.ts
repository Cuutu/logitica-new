import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import {
  normalizeGastosExtras,
  resolveSaldoDireccion,
  type LiquidacionGastoExtra,
  type SaldoDireccion,
} from "@/lib/liquidaciones/saldo";

export type {
  LiquidacionGastoExtra,
  SaldoDireccion,
} from "@/lib/liquidaciones/saldo";

export {
  normalizeGastosExtras,
  parseGastosExtrasJson,
  resolveSaldoDireccion,
  saldoDireccionLabel,
} from "@/lib/liquidaciones/saldo";

export type CobroRetenidoPreview = {
  cobroId: string;
  envioId: string;
  destinatario: string;
  cobradoAt: Date;
  pagador: string | null;
  medioPago: string | null;
  importe: number;
};

export type LiquidacionPreview = {
  choferId: string;
  choferNombre: string;
  entregas: number;
  fallidos: number;
  rutas: number;
  colectas: number;
  /** @deprecated Preferir saldoFinal. Igual a saldoFinal. */
  total: number;
  montoPorEntrega: number;
  montoPorColecta: number;
  montoEntregas: number;
  montoColectas: number;
  /** Ajustes netos (gastosExtras firmados). */
  montoGastos: number;
  totalEntregas: number;
  totalCobrosRetenidos: number;
  saldoFinal: number;
  saldoDireccion: SaldoDireccion;
  gastosExtras: LiquidacionGastoExtra[];
  lineas: {
    rutaId: string;
    fecha: Date;
    entregas: number;
    fallidos: number;
    colectas: number;
    monto: number;
  }[];
  cobrosRetenidos: CobroRetenidoPreview[];
};

function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Rutas ya incluidas en alguna liquidación del chofer (evita doble liquidación). */
export async function getRutaIdsYaLiquidadasChofer(
  choferId: string,
): Promise<string[]> {
  const lineas = await prisma.liquidacionLinea.findMany({
    where: { liquidacion: { choferId } },
    select: { rutaId: true },
  });
  return [...new Set(lineas.map((l) => l.rutaId))];
}

/** Cobros retenidos por el chofer aún no descontados en una liquidación. */
export async function getCobrosRetenidosElegibles(input: {
  choferId: string;
  logisticaId: string;
  periodoDesde: Date;
  periodoHasta: Date;
}): Promise<CobroRetenidoPreview[]> {
  const cobros = await prisma.envioCobro.findMany({
    where: {
      choferId: input.choferId,
      logisticaId: input.logisticaId,
      accion: "COBRAR",
      estadoNuevo: "COBRADO",
      tenedorFondos: "CHOFER",
      liquidacionId: null,
      cobradoAt: {
        gte: input.periodoDesde,
        lte: input.periodoHasta,
      },
    },
    include: {
      envio: {
        select: {
          id: true,
          destinatario: true,
          pagador: true,
          estadoCobro: true,
        },
      },
    },
    orderBy: { cobradoAt: "asc" },
  });

  return cobros
    .filter((c) => c.envio.estadoCobro === "COBRADO")
    .map((c) => ({
      cobroId: c.id,
      envioId: c.envioId,
      destinatario: c.envio.destinatario,
      cobradoAt: c.cobradoAt,
      pagador: c.envio.pagador,
      medioPago: c.medioPago,
      importe: toNum(c.importe),
    }));
}

export async function previewLiquidacion(input: {
  choferId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
  colectas?: number;
  gastosExtras?: LiquidacionGastoExtra[];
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

  const gastosNorm = normalizeGastosExtras(input.gastosExtras ?? []);
  if (!Array.isArray(gastosNorm)) return gastosNorm;

  const montoPorEntrega = toNum(tarifa.montoPorEntrega);
  const montoPorColecta = toNum(tarifa.montoPorColecta);
  const colectas = Math.max(0, Math.floor(input.colectas ?? 0));

  const yaLiquidadas = await getRutaIdsYaLiquidadasChofer(input.choferId);

  const rutas = await prisma.ruta.findMany({
    where: {
      choferId: input.choferId,
      ...rutaWhereLogistica(input.logisticaId),
      fecha: {
        gte: input.periodoDesde,
        lte: input.periodoHasta,
      },
      ...(yaLiquidadas.length > 0 ? { id: { notIn: yaLiquidadas } } : {}),
    },
    include: { envios: { select: { estado: true } } },
    orderBy: { fecha: "asc" },
  });

  const lineas = rutas.map((r) => {
    const entregas = r.envios.filter((e) => e.estado === "ENTREGADO").length;
    const fallidos = r.envios.filter((e) => e.estado === "FALLIDO").length;
    const monto = entregas * montoPorEntrega;
    return {
      rutaId: r.id,
      fecha: r.fecha,
      entregas,
      fallidos,
      colectas: 0,
      monto,
    };
  });

  const cobrosRetenidos = await getCobrosRetenidosElegibles({
    choferId: input.choferId,
    logisticaId: input.logisticaId,
    periodoDesde: input.periodoDesde,
    periodoHasta: input.periodoHasta,
  });

  const entregas = lineas.reduce((a, l) => a + l.entregas, 0);
  const fallidos = lineas.reduce((a, l) => a + l.fallidos, 0);
  const montoEntregas = entregas * montoPorEntrega;
  const montoColectas = colectas * montoPorColecta;
  const montoGastos = gastosNorm.reduce((a, g) => a + g.monto, 0);
  const totalEntregas = round2(montoEntregas + montoColectas);
  const totalCobrosRetenidos = round2(
    cobrosRetenidos.reduce((a, c) => a + c.importe, 0),
  );
  const saldoFinal = round2(
    totalEntregas - totalCobrosRetenidos + montoGastos,
  );

  return {
    choferId: chofer.id,
    choferNombre: chofer.user.nombre,
    entregas,
    fallidos,
    rutas: rutas.length,
    colectas,
    total: saldoFinal,
    montoPorEntrega,
    montoPorColecta,
    montoEntregas,
    montoColectas,
    montoGastos,
    totalEntregas,
    totalCobrosRetenidos,
    saldoFinal,
    saldoDireccion: resolveSaldoDireccion(saldoFinal),
    gastosExtras: gastosNorm,
    lineas,
    cobrosRetenidos,
  };
}

export async function createLiquidacion(input: {
  choferId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
  notas?: string;
  colectas?: number;
  gastosExtras?: LiquidacionGastoExtra[];
}) {
  const preview = await previewLiquidacion(input);
  if ("error" in preview) return preview;

  if (preview.rutas === 0 && preview.cobrosRetenidos.length === 0) {
    return {
      error: "Sin rutas ni cobros retenidos elegibles en el período",
    };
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

  const cobroIds = preview.cobrosRetenidos.map((c) => c.cobroId);

  try {
    const liquidacion = await prisma.$transaction(async (tx) => {
      // Re-lock: cobros aún libres
      if (cobroIds.length > 0) {
        const stillFree = await tx.envioCobro.count({
          where: {
            id: { in: cobroIds },
            liquidacionId: null,
            tenedorFondos: "CHOFER",
            estadoNuevo: "COBRADO",
            choferId: input.choferId,
            logisticaId: input.logisticaId,
          },
        });
        if (stillFree !== cobroIds.length) {
          throw new Error("COBROS_CONFLICT");
        }
      }

      const liq = await tx.liquidacion.create({
        data: {
          choferId: input.choferId,
          periodoDesde: input.periodoDesde,
          periodoHasta: input.periodoHasta,
          total: preview.saldoFinal,
          totalEntregas: preview.totalEntregas,
          totalCobrosRetenidos: preview.totalCobrosRetenidos,
          saldoFinal: preview.saldoFinal,
          entregas: preview.entregas,
          fallidos: preview.fallidos,
          rutas: preview.rutas,
          colectas: preview.colectas,
          gastosExtras: preview.gastosExtras,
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

      if (cobroIds.length > 0) {
        const updated = await tx.envioCobro.updateMany({
          where: {
            id: { in: cobroIds },
            liquidacionId: null,
            tenedorFondos: "CHOFER",
          },
          data: { liquidacionId: liq.id, requiereRendicion: false },
        });
        if (updated.count !== cobroIds.length) {
          throw new Error("COBROS_CONFLICT");
        }
      }

      return liq;
    });

    return {
      liquidacionId: liquidacion.id,
      total: preview.saldoFinal,
      saldoFinal: preview.saldoFinal,
      saldoDireccion: preview.saldoDireccion,
    };
  } catch (e) {
    if (e instanceof Error && e.message === "COBROS_CONFLICT") {
      return {
        error:
          "Un cobro ya fue incluido en otra liquidación. Refrescá e intentá de nuevo.",
      };
    }
    throw e;
  }
}

/** Al borrar borrador: liberar cobros retenidos. */
export async function deleteLiquidacionBorradorInTx(
  liquidacionId: string,
  choferId: string,
) {
  await prisma.$transaction(async (tx) => {
    await tx.envioCobro.updateMany({
      where: { liquidacionId },
      data: { liquidacionId: null, requiereRendicion: true },
    });
    await tx.liquidacion.delete({
      where: { id: liquidacionId, choferId },
    });
  });
}

export { formatMoney } from "@/lib/liquidaciones/format";
