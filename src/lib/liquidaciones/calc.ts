import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";

export type LiquidacionGastoExtra = {
  titulo: string;
  monto: number;
};

export type LiquidacionPreview = {
  choferId: string;
  choferNombre: string;
  entregas: number;
  fallidos: number;
  rutas: number;
  colectas: number;
  total: number;
  montoPorEntrega: number;
  montoPorColecta: number;
  montoEntregas: number;
  montoColectas: number;
  montoGastos: number;
  gastosExtras: LiquidacionGastoExtra[];
  lineas: {
    rutaId: string;
    fecha: Date;
    entregas: number;
    fallidos: number;
    colectas: number;
    monto: number;
  }[];
};

function toNum(d: { toString(): string } | null | undefined) {
  return d ? Number(d) : 0;
}

export function normalizeGastosExtras(
  raw: unknown,
): LiquidacionGastoExtra[] | { error: string } {
  if (raw == null) return [];
  if (!Array.isArray(raw)) return { error: "Gastos extras inválidos" };

  const out: LiquidacionGastoExtra[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { error: "Gasto extra inválido" };
    }
    const titulo = String(
      (item as { titulo?: unknown }).titulo ?? "",
    ).trim();
    const monto = Number((item as { monto?: unknown }).monto);
    if (!titulo) return { error: "Cada gasto necesita un título" };
    if (!Number.isFinite(monto) || monto <= 0) {
      return { error: "Cada gasto necesita un monto mayor a 0" };
    }
    out.push({ titulo, monto: Math.round(monto * 100) / 100 });
  }
  return out;
}

export function parseGastosExtrasJson(
  value: unknown,
): LiquidacionGastoExtra[] {
  const parsed = normalizeGastosExtras(value);
  return Array.isArray(parsed) ? parsed : [];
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

export async function previewLiquidacion(input: {
  choferId: string;
  periodoDesde: Date;
  periodoHasta: Date;
  logisticaId: string;
  /** Colectas cargadas a mano por la logística. Default 0. */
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

  const entregas = lineas.reduce((a, l) => a + l.entregas, 0);
  const fallidos = lineas.reduce((a, l) => a + l.fallidos, 0);
  const montoEntregas = entregas * montoPorEntrega;
  const montoColectas = colectas * montoPorColecta;
  const montoGastos = gastosNorm.reduce((a, g) => a + g.monto, 0);
  const total = montoEntregas + montoColectas + montoGastos;

  return {
    choferId: chofer.id,
    choferNombre: chofer.user.nombre,
    entregas,
    fallidos,
    rutas: rutas.length,
    colectas,
    total,
    montoPorEntrega,
    montoPorColecta,
    montoEntregas,
    montoColectas,
    montoGastos,
    gastosExtras: gastosNorm,
    lineas,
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

  if (preview.rutas === 0) {
    return { error: "Sin rutas elegibles en el período seleccionado" };
  }

  if (preview.total <= 0) {
    return {
      error: "El total tiene que ser mayor a 0 (entregas, colectas o gastos)",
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

  const liquidacion = await prisma.liquidacion.create({
    data: {
      choferId: input.choferId,
      periodoDesde: input.periodoDesde,
      periodoHasta: input.periodoHasta,
      total: preview.total,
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

  return { liquidacionId: liquidacion.id, total: preview.total };
}

export { formatMoney } from "@/lib/liquidaciones/format";
