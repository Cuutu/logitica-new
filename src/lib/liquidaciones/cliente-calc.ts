import { prisma } from "@/lib/prisma";
import { clienteWhereLogistica, envioWhereLogistica } from "@/lib/tenant";
import {
  DEFAULT_TARIFA_CLIENTE,
  buildTarifaByZona,
  montoEnvioCliente,
  toNum,
} from "@/lib/liquidaciones/cliente-tarifa";
import {
  saldoPendiente,
  totalACobrar,
} from "@/lib/liquidaciones/cliente-liquidacion-utils";

export async function getEnvioIdsYaLiquidados(
  logisticaId: string,
  clienteId?: string,
) {
  const lineas = await prisma.liquidacionClienteLinea.findMany({
    where: {
      envio: {
        ...(clienteId ? { clienteId } : {}),
        ...envioWhereLogistica(logisticaId),
      },
    },
    select: { envioId: true },
  });
  return new Set(lineas.map((l) => l.envioId));
}

export async function getSaldoPendienteAnterior(clienteId: string) {
  const abiertas = await prisma.liquidacionCliente.findMany({
    where: {
      clienteId,
      estado: "CERRADA",
      consolidadaEnId: null,
    },
    select: {
      id: true,
      total: true,
      saldoAnterior: true,
      montoPagado: true,
    },
  });

  const ids: string[] = [];
  let monto = 0;
  for (const l of abiertas) {
    const pend = saldoPendiente(l);
    if (pend > 0) {
      monto += pend;
      ids.push(l.id);
    }
  }
  return { monto, liquidacionIds: ids };
}

export type LiquidacionClienteLineaPreview = {
  envioId: string;
  destinatario: string;
  zonaId: string | null;
  zonaNombre: string;
  monto: number;
};

export type LiquidacionClientePreview = {
  clienteId: string;
  clienteNombre: string;
  entregas: number;
  fallidos: number;
  tarifaUnit: number;
  total: number;
  saldoAnterior: number;
  totalACobrar: number;
  porZona: { zonaNombre: string; cantidad: number; subtotal: number }[];
  lineas: LiquidacionClienteLineaPreview[];
};

export async function previewLiquidacionCliente(input: {
  clienteId: string;
  logisticaId: string;
}): Promise<LiquidacionClientePreview | { error: string }> {
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: input.clienteId,
      ...clienteWhereLogistica(input.logisticaId),
      systemKey: null,
    },
    select: {
      id: true,
      nombre: true,
      tarifaPorEnvio: true,
      tarifasZona: { select: { zonaId: true, monto: true } },
    },
  });

  if (!cliente) return { error: "Cliente no encontrado" };

  const borrador = await prisma.liquidacionCliente.findFirst({
    where: { clienteId: input.clienteId, estado: "BORRADOR" },
    select: { id: true },
  });
  if (borrador) {
    return { error: "Ya hay una liquidación en borrador. Cerrala o borrala primero." };
  }

  const fallback = toNum(cliente.tarifaPorEnvio) || DEFAULT_TARIFA_CLIENTE;
  const tarifaByZona = buildTarifaByZona(cliente.tarifasZona);
  const yaLiquidados = await getEnvioIdsYaLiquidados(
    input.logisticaId,
    input.clienteId,
  );

  const liquidadoIds = [...yaLiquidados];
  const envios = await prisma.envio.findMany({
    where: {
      clienteId: input.clienteId,
      ...envioWhereLogistica(input.logisticaId),
      estado: { in: ["ENTREGADO", "FALLIDO"] },
      ...(liquidadoIds.length > 0 ? { id: { notIn: liquidadoIds } } : {}),
    },
    select: {
      id: true,
      estado: true,
      destinatario: true,
      zonaId: true,
      zona: { select: { nombre: true } },
    },
    orderBy: { updatedAt: "asc" },
  });

  const entregas = envios.filter((e) => e.estado === "ENTREGADO");
  const fallidos = envios.filter((e) => e.estado === "FALLIDO").length;

  const lineas: LiquidacionClienteLineaPreview[] = entregas.map((e) => {
    const zonaNombre = e.zona?.nombre ?? "Sin zona";
    const monto = montoEnvioCliente(e.zonaId, tarifaByZona, fallback);
    return {
      envioId: e.id,
      destinatario: e.destinatario,
      zonaId: e.zonaId,
      zonaNombre,
      monto,
    };
  });

  const total = lineas.reduce((a, l) => a + l.monto, 0);
  const { monto: saldoAnterior } = await getSaldoPendienteAnterior(input.clienteId);

  if (total === 0 && fallidos === 0 && saldoAnterior === 0) {
    return { error: "No hay envíos nuevos ni saldo pendiente para liquidar" };
  }

  const porZonaMap = new Map<string, { cantidad: number; subtotal: number }>();
  for (const l of lineas) {
    const cur = porZonaMap.get(l.zonaNombre) ?? { cantidad: 0, subtotal: 0 };
    cur.cantidad += 1;
    cur.subtotal += l.monto;
    porZonaMap.set(l.zonaNombre, cur);
  }

  const porZona = [...porZonaMap.entries()].map(([zonaNombre, v]) => ({
    zonaNombre,
    cantidad: v.cantidad,
    subtotal: v.subtotal,
  }));

  const tarifaUnit =
    lineas.length > 0 ? Math.round((total / lineas.length) * 100) / 100 : fallback;

  return {
    clienteId: cliente.id,
    clienteNombre: cliente.nombre,
    entregas: entregas.length,
    fallidos,
    tarifaUnit,
    total,
    saldoAnterior,
    totalACobrar: total + saldoAnterior,
    porZona,
    lineas,
  };
}

export async function createLiquidacionCliente(input: {
  clienteId: string;
  logisticaId: string;
  notas?: string;
}) {
  const preview = await previewLiquidacionCliente(input);
  if ("error" in preview) return preview;

  const { monto: saldoAnterior, liquidacionIds } =
    await getSaldoPendienteAnterior(input.clienteId);

  const fechas = await prisma.envio.findMany({
    where: { id: { in: preview.lineas.map((l) => l.envioId) } },
    select: { updatedAt: true },
    orderBy: { updatedAt: "asc" },
  });

  const hoy = new Date();
  const periodoDesde = fechas[0]?.updatedAt ?? hoy;
  const periodoHasta = fechas[fechas.length - 1]?.updatedAt ?? hoy;

  const liquidacion = await prisma.$transaction(async (tx) => {
    const created = await tx.liquidacionCliente.create({
      data: {
        clienteId: input.clienteId,
        periodoDesde,
        periodoHasta,
        total: preview.total,
        saldoAnterior,
        entregas: preview.entregas,
        fallidos: preview.fallidos,
        tarifaUnit: preview.tarifaUnit,
        notas: input.notas?.trim() || null,
        estado: "CERRADA",
        cerradaAt: new Date(),
        lineas: {
          create: preview.lineas.map((l) => ({
            envioId: l.envioId,
            zonaId: l.zonaId,
            zonaNombre: l.zonaNombre,
            destinatario: l.destinatario,
            monto: l.monto,
          })),
        },
      },
    });

    if (liquidacionIds.length > 0) {
      await tx.liquidacionCliente.updateMany({
        where: { id: { in: liquidacionIds } },
        data: { consolidadaEnId: created.id },
      });
    }

    return created;
  });

  return {
    liquidacionId: liquidacion.id,
    total: totalACobrar(liquidacion),
  };
}

export { formatMoney } from "@/lib/liquidaciones/format";
