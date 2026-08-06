import { prisma } from "@/lib/prisma";
import {
  clienteWhereLogistica,
  clienteWhereComercial,
} from "@/lib/tenant";
import { envioWhereLogistica } from "@/lib/tenant";
import { getEnvioIdsYaLiquidados } from "@/lib/liquidaciones/cliente-calc";
import {
  DEFAULT_TARIFA_CLIENTE,
  buildTarifaByZona,
  montoEnvioCliente,
  toNum,
} from "@/lib/liquidaciones/cliente-tarifa";
import type { EstadoLiquidacion } from "@/generated/prisma/client";
import {
  saldoPendiente,
  totalACobrar,
} from "@/lib/liquidaciones/cliente-liquidacion-utils";
import { dateKeyAr } from "@/lib/timezone-ar";

export type EnvioSinLiquidarRow = {
  id: string;
  destinatario: string;
  zonaNombre: string;
  fecha: Date;
  monto: number;
};

export type ClienteLiquidacionRow = {
  id: string;
  estado: EstadoLiquidacion;
  total: number;
  saldoAnterior: number;
  montoPagado: number;
  saldoPendiente: number;
  totalACobrar: number;
  entregas: number;
  periodoDesde: string;
  periodoHasta: string;
  createdAt: string;
};

export type ClienteLiquidacionResumen = {
  clienteId: string;
  clienteNombre: string;
  sinLiquidarCount: number;
  sinLiquidarMonto: number;
  porCobrar: number;
  porZona: { zonaNombre: string; cantidad: number; subtotal: number }[];
  ultimosEnvios: EnvioSinLiquidarRow[];
  enviosSinLiquidar: EnvioSinLiquidarRow[];
  borradorId: string | null;
  liquidaciones: ClienteLiquidacionRow[];
};

function fmtDate(d: Date) {
  return dateKeyAr(d);
}

function buildPorZona(envios: EnvioSinLiquidarRow[]) {
  const map = new Map<string, { cantidad: number; subtotal: number }>();
  for (const e of envios) {
    const cur = map.get(e.zonaNombre) ?? { cantidad: 0, subtotal: 0 };
    cur.cantidad += 1;
    cur.subtotal += e.monto;
    map.set(e.zonaNombre, cur);
  }
  return [...map.entries()].map(([zonaNombre, v]) => ({
    zonaNombre,
    cantidad: v.cantidad,
    subtotal: v.subtotal,
  }));
}

export async function getClientesLiquidacionResumen(
  logisticaId: string,
): Promise<ClienteLiquidacionResumen[]> {
  const clienteScope = clienteWhereComercial(logisticaId);
  const envioScope = envioWhereLogistica(logisticaId);

  const [clientes, liquidaciones, yaLiquidados] = await Promise.all([
    prisma.cliente.findMany({
      where: clienteScope,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        tarifaPorEnvio: true,
        tarifasZona: { select: { zonaId: true, monto: true } },
      },
    }),
    prisma.liquidacionCliente.findMany({
      where: { cliente: clienteScope },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        clienteId: true,
        estado: true,
        total: true,
        saldoAnterior: true,
        montoPagado: true,
        entregas: true,
        periodoDesde: true,
        periodoHasta: true,
        createdAt: true,
        consolidadaEnId: true,
      },
    }),
    getEnvioIdsYaLiquidados(logisticaId),
  ]);

  const liquidadoIds = [...yaLiquidados];
  const envioWhere = {
    ...envioScope,
    estado: "ENTREGADO" as const,
    ...(liquidadoIds.length > 0 ? { id: { notIn: liquidadoIds } } : {}),
  };

  const enviosSinLiquidar = await prisma.envio.findMany({
    where: envioWhere,
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      clienteId: true,
      destinatario: true,
      zonaId: true,
      updatedAt: true,
      zona: { select: { nombre: true } },
    },
  });

  const liqByCliente = new Map<string, typeof liquidaciones>();
  for (const l of liquidaciones) {
    const list = liqByCliente.get(l.clienteId) ?? [];
    list.push(l);
    liqByCliente.set(l.clienteId, list);
  }

  const enviosByCliente = new Map<string, typeof enviosSinLiquidar>();
  for (const e of enviosSinLiquidar) {
    const list = enviosByCliente.get(e.clienteId) ?? [];
    list.push(e);
    enviosByCliente.set(e.clienteId, list);
  }

  const resumen: ClienteLiquidacionResumen[] = clientes.map((c) => {
    const fallback = toNum(c.tarifaPorEnvio) || DEFAULT_TARIFA_CLIENTE;
    const tarifaByZona = buildTarifaByZona(c.tarifasZona);
    const liqs = liqByCliente.get(c.id) ?? [];
    const rawEnvios = enviosByCliente.get(c.id) ?? [];

    const enviosRows: EnvioSinLiquidarRow[] = rawEnvios.map((e) => ({
      id: e.id,
      destinatario: e.destinatario,
      zonaNombre: e.zona?.nombre ?? "Sin zona",
      fecha: e.updatedAt,
      monto: montoEnvioCliente(e.zonaId, tarifaByZona, fallback),
    }));

    const sinLiquidarMonto = enviosRows.reduce((a, e) => a + e.monto, 0);
    const porCobrar = liqs
      .filter((l) => l.estado === "CERRADA" && l.consolidadaEnId === null)
      .reduce((a, l) => a + saldoPendiente(l), 0);
    const borrador = liqs.find((l) => l.estado === "BORRADOR");

    return {
      clienteId: c.id,
      clienteNombre: c.nombre,
      sinLiquidarCount: enviosRows.length,
      sinLiquidarMonto,
      porCobrar,
      porZona: buildPorZona(enviosRows),
      ultimosEnvios: enviosRows.slice(0, 5),
      enviosSinLiquidar: enviosRows,
      borradorId: borrador?.id ?? null,
      liquidaciones: liqs.slice(0, 15).map((l) => ({
        id: l.id,
        estado: l.estado,
        total: Number(l.total),
        saldoAnterior: Number(l.saldoAnterior),
        montoPagado: Number(l.montoPagado),
        saldoPendiente: saldoPendiente(l),
        totalACobrar: totalACobrar(l),
        entregas: l.entregas,
        periodoDesde: fmtDate(l.periodoDesde),
        periodoHasta: fmtDate(l.periodoHasta),
        createdAt: fmtDate(l.createdAt),
      })),
    };
  });

  return resumen.sort(
    (a, b) =>
      b.sinLiquidarMonto +
      b.porCobrar -
      (a.sinLiquidarMonto + a.porCobrar),
  );
}

export async function getClienteLiquidacionResumen(
  logisticaId: string,
  clienteId: string,
): Promise<ClienteLiquidacionResumen | null> {
  const all = await getClientesLiquidacionResumen(logisticaId);
  return all.find((c) => c.clienteId === clienteId) ?? null;
}
