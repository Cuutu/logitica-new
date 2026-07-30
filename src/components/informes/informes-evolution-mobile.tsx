"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { InformesEvolutionChart } from "@/components/informes/informes-evolution-chart";
import type { ChartGranularity } from "@/lib/informes/chart";
import type { ChartPoint } from "@/lib/informes/types";

function formatPromedio(n: number) {
  return n.toLocaleString("es-AR", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

/** Evolución colapsable — solo mobile. Desktop usa InformesEvolutionChart directo. */
export function InformesEvolutionMobile({
  data,
  summary,
  granularity,
}: {
  data: ChartPoint[];
  summary: {
    total: number;
    promedioDiario: number;
    peakLabel: string;
    peakTotal: number;
  };
  granularity: ChartGranularity;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="surface-card overflow-hidden p-3.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Evolución de envíos</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Total{" "}
            <span className="font-medium tabular-nums text-foreground">
              {summary.total}
            </span>
            {" · "}
            Promedio{" "}
            <span className="font-medium tabular-nums text-foreground">
              {formatPromedio(summary.promedioDiario)}
            </span>
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs font-medium text-foreground">
          {open ? "Ocultar" : "Ver evolución"}
          <ChevronDown
            className={cn(
              "size-3.5 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </span>
      </button>

      {open ? (
        <div className="mt-3 border-t border-border/40 pt-3">
          <InformesEvolutionChart
            data={data}
            summary={summary}
            granularity={granularity}
            variant="mobile"
          />
        </div>
      ) : null}
    </section>
  );
}
