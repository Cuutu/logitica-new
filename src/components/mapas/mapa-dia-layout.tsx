"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { EstadoBadge } from "@/components/envios/estado-badge";
import type { MapPoint } from "@/lib/map-utils";
import { cn } from "@/lib/utils";

type MapaDiaLayoutProps = {
  points: MapPoint[];
  height?: string;
};

export function MapaDiaLayout({ points, height }: MapaDiaLayoutProps) {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  if (points.length === 0) {
    return (
      <MapaEnvios points={points} height={height} showLegend={false} />
    );
  }

  const sorted = [...points].sort(
    (a, b) => (a.orden ?? 999) - (b.orden ?? 999),
  );

  return (
    <div className="grid min-h-0 lg:grid-cols-[300px_1fr]">
      <div
        className="max-h-[280px] overflow-y-auto border-b lg:max-h-none lg:border-b-0 lg:border-r"
        style={height ? { maxHeight: height } : undefined}
      >
        <div className="sticky top-0 z-10 border-b bg-card/95 px-3 py-2 backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Envíos del día
          </p>
        </div>
        <ul className="divide-y">
          {sorted.map((point) => {
            const active = highlightedId === point.id;
            return (
              <li key={point.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setHighlightedId((prev) =>
                      prev === point.id ? null : point.id,
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setHighlightedId((prev) =>
                        prev === point.id ? null : point.id,
                      );
                    }
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/50",
                    active && "bg-primary/5 ring-1 ring-inset ring-primary/20",
                  )}
                >
                  {point.orden != null && (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold tabular-nums">
                      {point.orden}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{point.label}</p>
                    {point.sublabel && (
                      <p className="truncate text-xs text-muted-foreground">
                        {point.sublabel}
                      </p>
                    )}
                    {point.estado && (
                      <div className="mt-1.5">
                        <EstadoBadge estado={point.estado} />
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/admin/envios/${point.id}`}
                    className="mt-0.5 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-primary"
                    title="Ver envío"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ChevronRight className="size-4" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="min-h-[320px] lg:min-h-0">
        <MapaEnvios
          points={points}
          height={height}
          showLegend
          highlightedId={highlightedId}
          onHighlight={setHighlightedId}
        />
      </div>
    </div>
  );
}
