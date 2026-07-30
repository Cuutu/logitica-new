import type {
  ChartPoint,
  DailyPoint,
  InformesPeriodKey,
} from "@/lib/informes/types";

export type ChartGranularity = "day" | "week" | "month";

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addLocalDays(d: Date, days: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

function parseDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function dayKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shortMonth(d: Date) {
  return new Intl.DateTimeFormat("es-AR", { month: "short" })
    .format(d)
    .replace(/\./g, "")
    .trim();
}

function dayMonthLabel(d: Date) {
  return `${d.getDate()} ${shortMonth(d)}`;
}

/** Etiqueta de rango recortado al período real, p.ej. `1–7 jul`. */
export function formatClippedRangeLabel(from: Date, to: Date) {
  const sameMonth =
    from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  if (from.getTime() === to.getTime()) {
    return dayMonthLabel(from);
  }
  if (sameMonth) {
    return `${from.getDate()}–${to.getDate()} ${shortMonth(from)}`;
  }
  return `${dayMonthLabel(from)}–${dayMonthLabel(to)}`;
}

function monthStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function monthEnd(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export function resolveChartGranularity(
  period: InformesPeriodKey,
  dayCount: number,
): ChartGranularity {
  if (period === 7) return "day";
  if (period === 30 || period === 90) return "week";
  if (dayCount <= 14) return "day";
  if (dayCount <= 120) return "week";
  return "month";
}

type BucketMeta = { key: string; label: string; from: Date; to: Date };

/**
 * Semanas = bloques de 7 días desde el inicio del rango seleccionado
 * (no semanas ISO). Último bloque puede ser más corto.
 * Ej. 1–30 jul → 1–7, 8–14, 15–21, 22–28, 29–30.
 */
export function buildWeekBuckets(rangeFrom: Date, rangeTo: Date): BucketMeta[] {
  const from = startOfLocalDay(rangeFrom);
  const to = startOfLocalDay(rangeTo);
  const buckets: BucketMeta[] = [];
  let cursor = from;
  while (cursor <= to) {
    const end = addLocalDays(cursor, 6);
    const clippedEnd = end > to ? to : end;
    buckets.push({
      key: `${dayKey(cursor)}_${dayKey(clippedEnd)}`,
      label: formatClippedRangeLabel(cursor, clippedEnd),
      from: cursor,
      to: clippedEnd,
    });
    cursor = addLocalDays(clippedEnd, 1);
  }
  return buckets;
}

export function buildMonthBuckets(rangeFrom: Date, rangeTo: Date): BucketMeta[] {
  const from = startOfLocalDay(rangeFrom);
  const to = startOfLocalDay(rangeTo);
  const buckets: BucketMeta[] = [];
  let cursor = monthStart(from);
  while (cursor <= to) {
    const end = monthEnd(cursor);
    const clippedFrom = cursor < from ? from : cursor;
    const clippedTo = end > to ? to : end;
    if (clippedFrom <= to && clippedTo >= from) {
      const fullMonth =
        clippedFrom.getDate() === 1 &&
        clippedTo.getDate() === end.getDate() &&
        clippedFrom.getMonth() === clippedTo.getMonth() &&
        clippedFrom.getFullYear() === clippedTo.getFullYear();
      const label = fullMonth
        ? new Intl.DateTimeFormat("es-AR", {
            month: "short",
            year: "numeric",
          })
            .format(clippedFrom)
            .replace(/\./g, "")
            .trim()
        : formatClippedRangeLabel(clippedFrom, clippedTo);
      buckets.push({
        key: `${dayKey(clippedFrom)}_${dayKey(clippedTo)}`,
        label,
        from: clippedFrom,
        to: clippedTo,
      });
    }
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return buckets;
}

function findBucket(day: Date, buckets: BucketMeta[]): BucketMeta | undefined {
  const t = startOfLocalDay(day).getTime();
  return buckets.find((b) => t >= b.from.getTime() && t <= b.to.getTime());
}

/** Redondea el máximo a un tope visual limpio (dominio del eje Y). */
export function niceScaleMax(rawMax: number): number {
  if (rawMax <= 0) return 4;
  const exp = Math.floor(Math.log10(rawMax));
  const magnitude = 10 ** exp;
  const normalized = rawMax / magnitude;
  let nice: number;
  if (normalized <= 1) nice = 1;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 2.5) nice = 2.5;
  else if (normalized <= 5) nice = 5;
  else nice = 10;
  const result = nice * magnitude;
  return result < rawMax ? niceScaleMax(rawMax + magnitude / 10) : result;
}

/** Genera 4–5 ticks inclusivos de 0 a max. */
export function buildYTicks(max: number, count = 5): number[] {
  const steps = Math.max(3, count - 1);
  const ticks: number[] = [];
  for (let i = 0; i <= steps; i++) {
    ticks.push(Math.round((max * i) / steps));
  }
  return [...new Set(ticks)];
}

export function chartCategorySum(points: ChartPoint[]) {
  return points.reduce(
    (acc, p) => ({
      entregados: acc.entregados + p.entregados,
      fallidos: acc.fallidos + p.fallidos,
      pendientes: acc.pendientes + p.pendientes,
      total: acc.total + p.total,
    }),
    { entregados: 0, fallidos: 0, pendientes: 0, total: 0 },
  );
}

/** Valida que cada barra y el total cuadren. */
export function assertChartConsistency(
  points: ChartPoint[],
  expectedTotal: number,
): boolean {
  for (const p of points) {
    if (p.entregados + p.fallidos + p.pendientes !== p.total) return false;
  }
  const sum = chartCategorySum(points);
  return (
    sum.total === expectedTotal &&
    sum.entregados + sum.fallidos + sum.pendientes === expectedTotal
  );
}

export function buildChartSeries(
  daily: DailyPoint[],
  opts: {
    period: InformesPeriodKey;
    dayCount: number;
    from: Date;
    to: Date;
  },
): { chart: ChartPoint[]; granularity: ChartGranularity } {
  const granularity = resolveChartGranularity(opts.period, opts.dayCount);
  const rangeFrom = startOfLocalDay(opts.from);
  const rangeTo = startOfLocalDay(opts.to);

  if (granularity === "day") {
    return {
      granularity,
      chart: daily.map((d) => ({
        key: d.date,
        label: dayMonthLabel(parseDayKey(d.date)),
        entregados: d.entregados,
        fallidos: d.fallidos,
        pendientes: d.pendientes,
        total: d.entregados + d.fallidos + d.pendientes,
      })),
    };
  }

  const metas =
    granularity === "week"
      ? buildWeekBuckets(rangeFrom, rangeTo)
      : buildMonthBuckets(rangeFrom, rangeTo);

  const buckets = new Map<
    string,
    { label: string; entregados: number; fallidos: number; pendientes: number }
  >();

  for (const meta of metas) {
    buckets.set(meta.key, {
      label: meta.label,
      entregados: 0,
      fallidos: 0,
      pendientes: 0,
    });
  }

  for (const d of daily) {
    const meta = findBucket(parseDayKey(d.date), metas);
    if (!meta) continue;
    const row = buckets.get(meta.key)!;
    row.entregados += d.entregados;
    row.fallidos += d.fallidos;
    row.pendientes += d.pendientes;
  }

  const chart: ChartPoint[] = metas.map((meta) => {
    const row = buckets.get(meta.key)!;
    return {
      key: meta.key,
      label: row.label,
      entregados: row.entregados,
      fallidos: row.fallidos,
      pendientes: row.pendientes,
      total: row.entregados + row.fallidos + row.pendientes,
    };
  });

  return { chart, granularity };
}
