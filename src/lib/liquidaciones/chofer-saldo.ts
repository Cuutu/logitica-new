import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import { dateKeyAr } from "@/lib/timezone-ar";
import { getRutaIdsYaLiquidadasChofer } from "@/lib/liquidaciones/calc";

export type ChoferMovimientoSinLiquidar = {
  rutaId: string;
  fecha: string;
  entregas: number;
  fallidos: number;
  monto: number;
};

export type ChoferTrabajoSinLiquidar = {
  choferId: string;
  choferNombre: string;
  hasTarifa: boolean;
  montoPorEntrega: number;
  montoPorColecta: number;
  entregas: number;
  fallidos: number;
  /** Solo entregas — las colectas se cargan al generar. */
  totalEstimado: number;
  periodoDesde: string | null;
  periodoHasta: string | null;
  movimientos: ChoferMovimientoSinLiquidar[];
};

function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

/**
 * Trabajo de choferes activos aún no incluido en ninguna liquidación.
 * Estimado = solo entregas ENTREGADO × tarifa (colectas se cargan al generar).
 */
export async function getChoferesTrabajoSinLiquidar(
  logisticaId: string,
): Promise<ChoferTrabajoSinLiquidar[]> {
  const choferScope = choferWhereLogistica(logisticaId);

  const choferes = await prisma.chofer.findMany({
    where: { activo: true, ...choferScope },
    include: { user: { select: { nombre: true } }, tarifa: true },
    orderBy: { user: { nombre: "asc" } },
  });

  const result: ChoferTrabajoSinLiquidar[] = [];

  for (const chofer of choferes) {
    const yaLiquidadas = await getRutaIdsYaLiquidadasChofer(chofer.id);
    const rutas = await prisma.ruta.findMany({
      where: {
        choferId: chofer.id,
        ...rutaWhereLogistica(logisticaId),
        ...(yaLiquidadas.length > 0 ? { id: { notIn: yaLiquidadas } } : {}),
      },
      include: { envios: { select: { estado: true } } },
      orderBy: { fecha: "asc" },
    });

    const montoPorEntrega = toNum(chofer.tarifa?.montoPorEntrega);
    const montoPorColecta = toNum(chofer.tarifa?.montoPorColecta);
    const hasTarifa = Boolean(
      chofer.tarifa && (montoPorEntrega > 0 || montoPorColecta > 0),
    );

    if (rutas.length === 0) continue;

    const movimientos: ChoferMovimientoSinLiquidar[] = rutas.map((r) => {
      const entregas = r.envios.filter((e) => e.estado === "ENTREGADO").length;
      const fallidos = r.envios.filter((e) => e.estado === "FALLIDO").length;
      const monto = hasTarifa ? entregas * montoPorEntrega : 0;
      return {
        rutaId: r.id,
        fecha: dateKeyAr(r.fecha),
        entregas,
        fallidos,
        monto,
      };
    });

    const entregas = movimientos.reduce((a, m) => a + m.entregas, 0);
    const fallidos = movimientos.reduce((a, m) => a + m.fallidos, 0);
    const totalEstimado = movimientos.reduce((a, m) => a + m.monto, 0);

    result.push({
      choferId: chofer.id,
      choferNombre: chofer.user.nombre,
      hasTarifa,
      montoPorEntrega,
      montoPorColecta,
      entregas,
      fallidos,
      totalEstimado,
      periodoDesde: movimientos[0]?.fecha ?? null,
      periodoHasta: movimientos[movimientos.length - 1]?.fecha ?? null,
      movimientos,
    });
  }

  return result.sort((a, b) => {
    if (a.hasTarifa !== b.hasTarifa) return a.hasTarifa ? -1 : 1;
    return b.totalEstimado - a.totalEstimado;
  });
}
