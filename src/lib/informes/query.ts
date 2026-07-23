import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import {
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import type {
  DailyPoint,
  InformesData,
  InformesPeriod,
  MotivoRow,
  RankingRow,
} from "@/lib/informes/types";

export function parseInformesPeriod(value?: string): InformesPeriod {
  const n = Number(value);
  if (n === 7 || n === 30 || n === 90) return n;
  return 30;
}

function periodRange(days: InformesPeriod) {
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  from.setHours(0, 0, 0, 0);
  return { from, to };
}

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

function dayLabel(key: string) {
  const [y, m, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(new Date(y, m - 1, day));
}

function buildDailySeries(
  from: Date,
  to: Date,
  entregados: Map<string, number>,
  fallidos: Map<string, number>,
  creados: Map<string, number>,
): DailyPoint[] {
  const out: DailyPoint[] = [];
  const cursor = new Date(from);
  while (cursor <= to) {
    const key = dayKey(cursor);
    out.push({
      date: key,
      label: dayLabel(key),
      entregados: entregados.get(key) ?? 0,
      fallidos: fallidos.get(key) ?? 0,
      creados: creados.get(key) ?? 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function bump(map: Map<string, number>, date: Date) {
  const key = dayKey(date);
  map.set(key, (map.get(key) ?? 0) + 1);
}

function buildRanking(
  rows: { id: string; nombre: string; entregados: number; fallidos: number }[],
): RankingRow[] {
  return rows
    .map((r) => {
      const total = r.entregados + r.fallidos;
      return {
        ...r,
        total,
        tasa: total ? Math.round((r.entregados / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || b.tasa - a.tasa)
    .slice(0, 10);
}

export async function getInformesData(
  period: InformesPeriod,
  logisticaId: string,
): Promise<InformesData> {
  const { from, to } = periodRange(period);
  const envioScope = envioWhereLogistica(logisticaId);
  const rutaScope = rutaWhereLogistica(logisticaId);

  const [eventos, envios, rutas, estadoCounts] = await Promise.all([
    prisma.eventoEnvio.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        estado: { in: ["ENTREGADO", "FALLIDO"] },
        envio: envioScope,
      },
      select: {
        estado: true,
        createdAt: true,
        nota: true,
        envio: {
          select: {
            clienteId: true,
            cliente: { select: { nombre: true } },
            ruta: {
              select: {
                choferId: true,
                chofer: {
                  select: { user: { select: { nombre: true } } },
                },
              },
            },
          },
        },
      },
    }),
    prisma.envio.findMany({
      where: { createdAt: { gte: from, lte: to }, ...envioScope },
      select: {
        createdAt: true,
        estado: true,
        clienteId: true,
        cliente: { select: { nombre: true } },
      },
    }),
    prisma.ruta.findMany({
      where: { fecha: { gte: from, lte: to }, ...rutaScope },
      select: { estado: true },
    }),
    prisma.envio.groupBy({
      by: ["estado"],
      where: { createdAt: { gte: from, lte: to }, ...envioScope },
      _count: { _all: true },
    }),
  ]);

  const entregadosByDay = new Map<string, number>();
  const fallidosByDay = new Map<string, number>();
  const creadosByDay = new Map<string, number>();
  const motivos = new Map<string, number>();
  const choferMap = new Map<
    string,
    { nombre: string; entregados: number; fallidos: number }
  >();
  const clienteMap = new Map<
    string,
    { nombre: string; entregados: number; fallidos: number }
  >();

  let entregados = 0;
  let fallidos = 0;

  for (const ev of eventos) {
    if (ev.estado === "ENTREGADO") {
      entregados++;
      bump(entregadosByDay, ev.createdAt);
    } else {
      fallidos++;
      bump(fallidosByDay, ev.createdAt);
      const motivo = ev.nota?.trim() || "Sin motivo";
      motivos.set(motivo, (motivos.get(motivo) ?? 0) + 1);
    }

    const choferId = ev.envio.ruta?.choferId;
    const choferNombre = ev.envio.ruta?.chofer.user.nombre;
    if (choferId && choferNombre) {
      const row = choferMap.get(choferId) ?? {
        nombre: choferNombre,
        entregados: 0,
        fallidos: 0,
      };
      if (ev.estado === "ENTREGADO") row.entregados++;
      else row.fallidos++;
      choferMap.set(choferId, row);
    }

    const clienteId = ev.envio.clienteId;
    const clienteNombre = ev.envio.cliente.nombre;
    const cRow = clienteMap.get(clienteId) ?? {
      nombre: clienteNombre,
      entregados: 0,
      fallidos: 0,
    };
    if (ev.estado === "ENTREGADO") cRow.entregados++;
    else cRow.fallidos++;
    clienteMap.set(clienteId, cRow);
  }

  for (const e of envios) {
    bump(creadosByDay, e.createdAt);
  }

  const tasaBase = entregados + fallidos;
  const motivosFallido: MotivoRow[] = [...motivos.entries()]
    .map(([motivo, count]) => ({ motivo, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    period,
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    kpis: {
      creados: envios.length,
      entregados,
      fallidos,
      tasaExito: tasaBase ? Math.round((entregados / tasaBase) * 100) : 0,
      rutas: rutas.length,
      rutasFinalizadas: rutas.filter((r) => r.estado === "FINALIZADA").length,
    },
    daily: buildDailySeries(
      from,
      to,
      entregadosByDay,
      fallidosByDay,
      creadosByDay,
    ),
    porEstado: estadoCounts.map((e) => ({
      estado: ESTADO_ENVIO_LABELS[e.estado],
      count: e._count._all,
    })),
    choferes: buildRanking(
      [...choferMap.entries()].map(([id, v]) => ({ id, ...v })),
    ),
    clientes: buildRanking(
      [...clienteMap.entries()].map(([id, v]) => ({ id, ...v })),
    ),
    motivosFallido,
  };
}

/** Serie diaria liviana para el dashboard (sin rankings ni joins pesados). */
export async function getDashboardDailyChart(
  days: InformesPeriod,
  logisticaId: string,
): Promise<DailyPoint[]> {
  const { from, to } = periodRange(days);
  const envioScope = envioWhereLogistica(logisticaId);

  const [eventos, creados] = await Promise.all([
    prisma.eventoEnvio.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        estado: { in: ["ENTREGADO", "FALLIDO"] },
        envio: envioScope,
      },
      select: { estado: true, createdAt: true },
    }),
    prisma.envio.findMany({
      where: { createdAt: { gte: from, lte: to }, ...envioScope },
      select: { createdAt: true },
    }),
  ]);

  const entregadosByDay = new Map<string, number>();
  const fallidosByDay = new Map<string, number>();
  const creadosByDay = new Map<string, number>();

  for (const ev of eventos) {
    if (ev.estado === "ENTREGADO") bump(entregadosByDay, ev.createdAt);
    else bump(fallidosByDay, ev.createdAt);
  }
  for (const e of creados) bump(creadosByDay, e.createdAt);

  return buildDailySeries(
    from,
    to,
    entregadosByDay,
    fallidosByDay,
    creadosByDay,
  );
}
