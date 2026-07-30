import { describe, expect, it } from "vitest";
import {
  assertChartConsistency,
  buildChartSeries,
  chartCategorySum,
  formatClippedRangeLabel,
  niceScaleMax,
  resolveChartGranularity,
} from "@/lib/informes/chart";
import type { DailyPoint } from "@/lib/informes/types";
import { formatKpiDelta } from "@/components/informes/informes-kpi-card";

function day(
  date: string,
  partial: Partial<Pick<DailyPoint, "entregados" | "fallidos" | "pendientes" | "creados">> = {},
): DailyPoint {
  return {
    date,
    label: date,
    entregados: 0,
    fallidos: 0,
    pendientes: 0,
    creados: 0,
    ...partial,
  };
}

function rangeDays(fromYmd: string, toYmd: string, fill?: (ymd: string) => Partial<DailyPoint>) {
  const [fy, fm, fd] = fromYmd.split("-").map(Number);
  const [ty, tm, td] = toYmd.split("-").map(Number);
  const cursor = new Date(fy, fm - 1, fd);
  const end = new Date(ty, tm - 1, td);
  const out: DailyPoint[] = [];
  while (cursor <= end) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");
    const ymd = `${y}-${m}-${d}`;
    out.push(day(ymd, fill?.(ymd)));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

describe("informes chart grouping", () => {
  it("resuelve granularidad por período", () => {
    expect(resolveChartGranularity(7, 7)).toBe("day");
    expect(resolveChartGranularity(30, 30)).toBe("week");
    expect(resolveChartGranularity(90, 90)).toBe("week");
    expect(resolveChartGranularity("custom", 1)).toBe("day");
    expect(resolveChartGranularity("custom", 14)).toBe("day");
    expect(resolveChartGranularity("custom", 15)).toBe("week");
    expect(resolveChartGranularity("custom", 120)).toBe("week");
    expect(resolveChartGranularity("custom", 121)).toBe("month");
  });

  it("agrupa 30 días por semanas recortadas al rango", () => {
    const from = new Date(2026, 6, 1);
    const to = new Date(2026, 6, 30);
    const daily = rangeDays("2026-07-01", "2026-07-30", (ymd) =>
      ymd === "2026-07-03"
        ? { entregados: 2, fallidos: 1, pendientes: 1 }
        : ymd === "2026-07-29"
          ? { entregados: 5 }
          : {},
    );

    const { chart, granularity } = buildChartSeries(daily, {
      period: 30,
      dayCount: 30,
      from,
      to,
    });

    expect(granularity).toBe("week");
    expect(chart.map((c) => c.label)).toEqual([
      "1–7 jul",
      "8–14 jul",
      "15–21 jul",
      "22–28 jul",
      "29–30 jul",
    ]);

    const sum = chartCategorySum(chart);
    expect(sum.total).toBe(9);
    expect(sum.entregados + sum.fallidos + sum.pendientes).toBe(9);
    expect(assertChartConsistency(chart, 9)).toBe(true);
  });

  it("mantiene grupos en cero para continuidad", () => {
    const from = new Date(2026, 6, 1);
    const to = new Date(2026, 6, 7);
    const daily = rangeDays("2026-07-01", "2026-07-07");
    const { chart } = buildChartSeries(daily, {
      period: 7,
      dayCount: 7,
      from,
      to,
    });
    expect(chart).toHaveLength(7);
    expect(chart.every((c) => c.total === 0)).toBe(true);
  });

  it("etiqueta rango recortado en español", () => {
    expect(
      formatClippedRangeLabel(new Date(2026, 6, 1), new Date(2026, 6, 7)),
    ).toBe("1–7 jul");
    expect(
      formatClippedRangeLabel(new Date(2026, 5, 29), new Date(2026, 6, 2)),
    ).toMatch(/29 jun/);
  });

  it("niceScaleMax evita techos raros", () => {
    expect(niceScaleMax(1)).toBe(1);
    expect(niceScaleMax(3)).toBe(5);
    expect(niceScaleMax(50)).toBe(50);
    expect(niceScaleMax(51)).toBe(100);
  });
});

describe("kpi delta semantics", () => {
  const units = { unitSingular: "envío", unitPlural: "envíos" };

  it("sin base anterior no inventa aumentos", () => {
    expect(
      formatKpiDelta(
        { abs: 64, pct: null, previous: 0, comparable: false },
        units,
      ),
    ).toEqual({
      text: "Sin datos del período anterior",
      tone: "flat",
    });
  });

  it("fallidos ↑ es malo (rojo)", () => {
    const r = formatKpiDelta(
      { abs: 3, pct: 50, previous: 6, comparable: true },
      { unitSingular: "fallo", unitPlural: "fallos", invert: true },
    );
    expect(r.tone).toBe("bad");
    expect(r.text).toContain("↑");
  });

  it("fallidos ↓ es bueno (verde)", () => {
    const r = formatKpiDelta(
      { abs: -2, pct: -40, previous: 5, comparable: true },
      { unitSingular: "fallo", unitPlural: "fallos", invert: true },
    );
    expect(r.tone).toBe("good");
  });

  it("tasa sin intentos previos es no comparable", () => {
    expect(
      formatKpiDelta(
        { abs: 100, pct: null, previous: 0, comparable: false },
        { unitSingular: "punto", unitPlural: "puntos", asRate: true },
      ).text,
    ).toBe("Sin datos comparables");
  });
});
