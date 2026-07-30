import { prisma } from "@/lib/prisma";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import {
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import { buildChartSeries } from "@/lib/informes/chart";
import type {
  DailyPoint,
  InformesData,
  InformesKpis,
  InformesPeriod,
  InformesPeriodKey,
  KpiDelta,
  MotivoRow,
  RankingRow,
} from "@/lib/informes/types";

export type InformesRangeInput = {
  dias?: string | null;
  desde?: string | null;
  hasta?: string | null;
};

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function addLocalDays(d: Date, days: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

function parseYmd(ymd: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

export function dayKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dayLabel(key: string) {
  const [y, m, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(new Date(y, m - 1, day));
}

export function formatInformesRangeLabel(from: Date, to: Date) {
  const sameMonth =
    from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  const sameYear = from.getFullYear() === to.getFullYear();

  if (sameMonth) {
    const monthYear = new Intl.DateTimeFormat("es-AR", {
      month: "long",
      year: "numeric",
    }).format(from);
    return `${from.getDate()}–${to.getDate()} de ${monthYear}`;
  }

  const fmt = (d: Date, withYear: boolean) =>
    new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" as const } : {}),
    })
      .format(d)
      .replace(/\s*de\s*/gi, " ")
      .replace(/\./g, "")
      .trim();

  return `${fmt(from, !sameYear)} – ${fmt(to, true)}`;
}

export function parseInformesPeriod(value?: string | null): InformesPeriod {
  const n = Number(value);
  if (n === 7 || n === 30 || n === 90) return n;
  return 30;
}

export function resolveInformesRange(input: InformesRangeInput): {
  period: InformesPeriodKey;
  from: Date;
  to: Date;
  dayCount: number;
} {
  const dias = input.dias?.trim() ?? "";

  if (dias === "custom" || (input.desde && input.hasta)) {
    const fromRaw = parseYmd(input.desde ?? "");
    const toRaw = parseYmd(input.hasta ?? "");
    if (fromRaw && toRaw) {
      const from = startOfLocalDay(fromRaw);
      const to = endOfLocalDay(toRaw);
      if (from <= to) {
        const dayCount =
          Math.round(
            (startOfLocalDay(to).getTime() - from.getTime()) / 86_400_000,
          ) + 1;
        return {
          period: "custom",
          from,
          to,
          dayCount: Math.max(1, dayCount),
        };
      }
    }
  }

  const period = parseInformesPeriod(dias || undefined);
  const to = endOfLocalDay(new Date());
  const from = startOfLocalDay(addLocalDays(to, -(period - 1)));
  return { period, from, to, dayCount: period };
}

function previousRange(from: Date, dayCount: number) {
  const prevTo = endOfLocalDay(addLocalDays(from, -1));
  const prevFrom = startOfLocalDay(addLocalDays(prevTo, -(dayCount - 1)));
  return { from: prevFrom, to: prevTo };
}

function bump(map: Map<string, number>, date: Date) {
  const key = dayKey(date);
  map.set(key, (map.get(key) ?? 0) + 1);
}

function buildDailySeries(
  from: Date,
  to: Date,
  entregados: Map<string, number>,
  fallidos: Map<string, number>,
  creados: Map<string, number>,
  pendientes: Map<string, number>,
): DailyPoint[] {
  const out: DailyPoint[] = [];
  const cursor = startOfLocalDay(from);
  const end = startOfLocalDay(to);
  while (cursor <= end) {
    const key = dayKey(cursor);
    out.push({
      date: key,
      label: dayLabel(key),
      entregados: entregados.get(key) ?? 0,
      fallidos: fallidos.get(key) ?? 0,
      creados: creados.get(key) ?? 0,
      pendientes: pendientes.get(key) ?? 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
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

function kpiDelta(
  current: number,
  previous: number,
  opts?: { comparable?: boolean },
): KpiDelta {
  const abs = current - previous;
  const pct =
    previous === 0
      ? null
      : Math.round((abs / previous) * 100);
  const comparable = opts?.comparable ?? previous > 0;
  return { abs, pct, previous, comparable };
}

function emptyKpis(): InformesKpis {
  return {
    creados: 0,
    entregados: 0,
    fallidos: 0,
    tasaExito: 0,
    intentos: 0,
    rutas: 0,
    rutasFinalizadas: 0,
  };
}

async function loadKpisForRange(
  from: Date,
  to: Date,
  logisticaId: string,
): Promise<InformesKpis> {
  const envioScope = envioWhereLogistica(logisticaId);
  const rutaScope = rutaWhereLogistica(logisticaId);

  const [eventos, creadosCount, rutas] = await Promise.all([
    prisma.eventoEnvio.groupBy({
      by: ["estado"],
      where: {
        createdAt: { gte: from, lte: to },
        estado: { in: ["ENTREGADO", "FALLIDO"] },
        envio: envioScope,
      },
      _count: { _all: true },
    }),
    prisma.envio.count({
      where: { createdAt: { gte: from, lte: to }, ...envioScope },
    }),
    prisma.ruta.findMany({
      where: { fecha: { gte: from, lte: to }, ...rutaScope },
      select: { estado: true },
    }),
  ]);

  let entregados = 0;
  let fallidos = 0;
  for (const row of eventos) {
    if (row.estado === "ENTREGADO") entregados = row._count._all;
    if (row.estado === "FALLIDO") fallidos = row._count._all;
  }
  const intentos = entregados + fallidos;

  return {
    creados: creadosCount,
    entregados,
    fallidos,
    intentos,
    tasaExito: intentos ? Math.round((entregados / intentos) * 100) : 0,
    rutas: rutas.length,
    rutasFinalizadas: rutas.filter((r) => r.estado === "FINALIZADA").length,
  };
}

export async function getInformesData(
  input: InformesRangeInput | InformesPeriod,
  logisticaId: string,
): Promise<InformesData> {
  const rangeInput: InformesRangeInput =
    typeof input === "number" ? { dias: String(input) } : input;

  const { period, from, to, dayCount } = resolveInformesRange(rangeInput);
  const prev = previousRange(from, dayCount);
  const envioScope = envioWhereLogistica(logisticaId);
  const rutaScope = rutaWhereLogistica(logisticaId);

  const [eventos, envios, rutas, estadoCounts, previousKpis] = await Promise.all([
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
    loadKpisForRange(prev.from, prev.to, logisticaId),
  ]);

  const entregadosByDay = new Map<string, number>();
  const fallidosByDay = new Map<string, number>();
  const creadosByDay = new Map<string, number>();
  const chartEntregados = new Map<string, number>();
  const chartFallidos = new Map<string, number>();
  const chartPendientes = new Map<string, number>();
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
    // Stacked chart: envíos creados en el día, agrupados por estado actual real.
    if (e.estado === "ENTREGADO") bump(chartEntregados, e.createdAt);
    else if (e.estado === "FALLIDO") bump(chartFallidos, e.createdAt);
    else bump(chartPendientes, e.createdAt);
  }

  const intentos = entregados + fallidos;
  const kpis: InformesKpis = {
    creados: envios.length,
    entregados,
    fallidos,
    intentos,
    tasaExito: intentos ? Math.round((entregados / intentos) * 100) : 0,
    rutas: rutas.length,
    rutasFinalizadas: rutas.filter((r) => r.estado === "FINALIZADA").length,
  };

  // Serie diaria (eventos + creados) para dashboard home / export.
  const daily = buildDailySeries(
    from,
    to,
    entregadosByDay,
    fallidosByDay,
    creadosByDay,
    chartPendientes,
  );

  // Serie del gráfico de Informes: apilada por estado del envío creado ese día.
  const chartDaily = buildDailySeries(
    from,
    to,
    chartEntregados,
    chartFallidos,
    creadosByDay,
    chartPendientes,
  );
  const { chart, granularity } = buildChartSeries(chartDaily, {
    period,
    dayCount,
    from,
    to,
  });

  const chartTotal = chart.reduce((a, p) => a + p.total, 0);
  const peak = chart.reduce(
    (best, p) => (p.total > best.total ? p : best),
    chart[0] ?? {
      key: "",
      label: "—",
      entregados: 0,
      fallidos: 0,
      pendientes: 0,
      total: 0,
    },
  );

  const motivosFallido: MotivoRow[] = [...motivos.entries()]
    .map(([motivo, count]) => ({ motivo, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    period,
    from: dayKey(from),
    to: dayKey(to),
    dayCount,
    rangeLabel: formatInformesRangeLabel(from, to),
    kpis,
    previousKpis: previousKpis ?? emptyKpis(),
    deltas: {
      creados: kpiDelta(kpis.creados, previousKpis.creados),
      entregados: kpiDelta(kpis.entregados, previousKpis.entregados),
      fallidos: kpiDelta(kpis.fallidos, previousKpis.fallidos),
      tasaExito: kpiDelta(kpis.tasaExito, previousKpis.tasaExito, {
        comparable: previousKpis.intentos > 0,
      }),
    },
    daily,
    chart,
    chartGranularity: granularity,
    chartSummary: {
      total: chartTotal,
      promedioDiario:
        dayCount > 0 ? Math.round((chartTotal / dayCount) * 10) / 10 : 0,
      peakLabel: peak.total > 0 ? peak.label : "—",
      peakTotal: peak.total,
    },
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
  const data = await getInformesData({ dias: String(days) }, logisticaId);
  return data.daily;
}
