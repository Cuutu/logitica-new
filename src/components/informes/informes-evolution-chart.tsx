"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import {
  buildYTicks,
  niceScaleMax,
  type ChartGranularity,
} from "@/lib/informes/chart";
import type { ChartPoint } from "@/lib/informes/types";

const PLOT_H_DESKTOP = 168;
const PLOT_H_MOBILE = 200;

function pluralize(n: number, singular: string, plural: string) {
  return n === 1 ? singular : plural;
}

function peakTitle(granularity: ChartGranularity) {
  if (granularity === "week") return "Semana pico";
  if (granularity === "month") return "Mes pico";
  return "Día pico";
}

function formatPromedio(n: number) {
  return n.toLocaleString("es-AR", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

export function InformesEvolutionChart({
  data,
  summary,
  granularity,
  variant = "desktop",
}: {
  data: ChartPoint[];
  summary: {
    total: number;
    promedioDiario: number;
    peakLabel: string;
    peakTotal: number;
  };
  granularity: ChartGranularity;
  /** `mobile` oculta encabezado duplicado (lo maneja el collapsible). */
  variant?: "desktop" | "mobile";
}) {
  const tipId = useId();
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const hasData = data.some((d) => d.total > 0);
  const rawMax = Math.max(0, ...data.map((d) => d.total));
  const yMax = niceScaleMax(rawMax);
  const yTicks = buildYTicks(yMax, 5);
  const labelStep = Math.max(1, Math.ceil(data.length / 8));
  const hovered = data.find((d) => d.key === hoverKey) ?? null;
  const plotH = variant === "mobile" ? PLOT_H_MOBILE : PLOT_H_DESKTOP;
  const isMobile = variant === "mobile";

  return (
    <div className="space-y-2.5">
      {!isMobile ? (
      <div className="flex flex-col gap-2 border-b border-border/40 pb-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold sm:text-base">
            Evolución de envíos
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Actividad del período seleccionado
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[11px] text-muted-foreground sm:justify-end sm:text-xs">
          <span>
            Total{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {summary.total}
            </span>
          </span>
          <span className="hidden text-border sm:inline" aria-hidden>
            ·
          </span>
          <span>
            Promedio diario{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {formatPromedio(summary.promedioDiario)}
            </span>
          </span>
          <span className="hidden text-border sm:inline" aria-hidden>
            ·
          </span>
          <span>
            {peakTitle(granularity)}{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {summary.peakTotal > 0
                ? `${summary.peakLabel} · ${summary.peakTotal}`
                : "—"}
            </span>
          </span>
        </div>
      </div>
      ) : null}

      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-primary" aria-hidden />
          Entregados
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-red-400/55" aria-hidden />
          Fallidos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-emerald-950/80" aria-hidden />
          Pendientes / otros
        </span>
      </div>

      {!hasData ? (
        <div
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/10 px-4 text-center"
          style={{ height: plotH }}
          role="status"
        >
          <p className="text-sm font-medium text-foreground/90">
            No hay envíos para este período
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Cuando se creen envíos en el rango seleccionado, vas a ver la
            evolución acá.
          </p>
        </div>
      ) : (
        <div className="relative pt-1">
          {hovered ? (
            <div
              id={tipId}
              role="tooltip"
              className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-[calc(100%-4px)] rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-[11px] shadow-md"
            >
              <p className="font-semibold text-foreground">{hovered.label}</p>
              <p className="mt-0.5 text-muted-foreground">
                Entregados:{" "}
                <span className="tabular-nums text-foreground">
                  {hovered.entregados}
                </span>
              </p>
              <p className="text-muted-foreground">
                Fallidos:{" "}
                <span className="tabular-nums text-foreground">
                  {hovered.fallidos}
                </span>
              </p>
              <p className="text-muted-foreground">
                Pendientes / otros:{" "}
                <span className="tabular-nums text-foreground">
                  {hovered.pendientes}
                </span>
              </p>
              <p className="mt-0.5 border-t border-border/50 pt-0.5 font-medium text-foreground">
                Total: {hovered.total}{" "}
                {pluralize(hovered.total, "envío", "envíos")}
              </p>
            </div>
          ) : null}

          <div
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-1.5"
            role="img"
            aria-label="Evolución de envíos por fecha"
          >
            {/* Eje Y */}
            <div
              className="relative text-right"
              style={{ height: plotH }}
              aria-hidden
            >
              {yTicks.map((tick) => {
                const bottom = (tick / yMax) * plotH;
                return (
                  <span
                    key={tick}
                    className="absolute right-0 -translate-y-1/2 text-[9px] tabular-nums text-muted-foreground/80"
                    style={{ bottom }}
                  >
                    {tick}
                  </span>
                );
              })}
            </div>

            {/* Área de plot */}
            <div className="min-w-0">
              <div
                className="relative border-b border-l border-border/50"
                style={{ height: plotH }}
              >
                {yTicks
                  .filter((t) => t > 0)
                  .map((tick) => (
                    <div
                      key={tick}
                      className="pointer-events-none absolute right-0 left-0 border-t border-border/25"
                      style={{ bottom: (tick / yMax) * plotH }}
                      aria-hidden
                    />
                  ))}

                <div className="absolute inset-0 flex items-end gap-1 px-0.5">
                  {data.map((d) => {
                    const barH =
                      d.total > 0
                        ? Math.max(3, Math.round((d.total / yMax) * plotH))
                        : 0;
                    const eH =
                      d.total > 0
                        ? Math.round((d.entregados / d.total) * barH)
                        : 0;
                    const fH =
                      d.total > 0
                        ? Math.round((d.fallidos / d.total) * barH)
                        : 0;
                    const pH = Math.max(0, barH - eH - fH);
                    const isHot = hoverKey === d.key;

                    return (
                      <button
                        key={d.key}
                        type="button"
                        className={cn(
                          "group relative flex h-full min-w-0 flex-1 flex-col justify-end outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                          hoverKey && !isHot && "opacity-45",
                        )}
                        aria-label={`${d.label}: ${d.entregados} entregados, ${d.fallidos} fallidos, ${d.pendientes} pendientes, total ${d.total}`}
                        aria-describedby={isHot ? tipId : undefined}
                        onMouseEnter={() => setHoverKey(d.key)}
                        onMouseLeave={() => setHoverKey(null)}
                        onFocus={() => setHoverKey(d.key)}
                        onBlur={() => setHoverKey(null)}
                      >
                        <div
                          className="mx-auto flex w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-t-[3px]"
                          style={{ height: barH }}
                        >
                          {pH > 0 ? (
                            <div
                              className="w-full shrink-0 bg-emerald-950/75"
                              style={{ height: pH }}
                            />
                          ) : null}
                          {fH > 0 ? (
                            <div
                              className="w-full shrink-0 bg-red-400/55"
                              style={{ height: fH }}
                            />
                          ) : null}
                          {eH > 0 ? (
                            <div
                              className="w-full shrink-0 bg-primary"
                              style={{ height: eH }}
                            />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Etiquetas X — debajo de la línea base */}
              <div className="mt-1 flex gap-1 px-0.5">
                {data.map((d, index) => {
                  const showLabel =
                    data.length <= 8 ||
                    index % labelStep === 0 ||
                    index === data.length - 1;
                  return (
                    <div
                      key={d.key}
                      className="min-w-0 flex-1 text-center"
                    >
                      {showLabel ? (
                        <span className="block truncate text-[9px] leading-tight text-muted-foreground">
                          {d.label}
                        </span>
                      ) : (
                        <span className="block h-3" aria-hidden />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
