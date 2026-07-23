"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { EstadoBadge } from "@/components/envios/estado-badge";
import type { MapPoint, MapRouteLayer } from "@/lib/map-utils";
import { cn } from "@/lib/utils";

type MapaDiaLayoutProps = {
  points: MapPoint[];
  routes?: MapRouteLayer[];
  height?: string;
};

type Selection =
  | { type: "ruta"; id: string }
  | { type: "sin-asignar" }
  | null;

export function MapaDiaLayout({
  points,
  routes = [],
  height,
}: MapaDiaLayoutProps) {
  const groups = useMemo(() => {
    const byRuta = new Map<
      string,
      { id: string; label: string; color: string; points: MapPoint[] }
    >();
    const sinAsignar: MapPoint[] = [];

    for (const p of points) {
      if (!p.rutaId || !p.routeColor) {
        sinAsignar.push(p);
        continue;
      }
      const existing = byRuta.get(p.rutaId);
      if (existing) {
        existing.points.push(p);
      } else {
        byRuta.set(p.rutaId, {
          id: p.rutaId,
          label: p.choferNombre ?? "Chofer",
          color: p.routeColor,
          points: [p],
        });
      }
    }

    for (const g of byRuta.values()) {
      g.points.sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999));
    }

    return {
      rutas: [...byRuta.values()],
      sinAsignar: sinAsignar.sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999)),
    };
  }, [points]);

  const [selection, setSelection] = useState<Selection>(() => {
    if (groups.rutas[0]) return { type: "ruta", id: groups.rutas[0].id };
    if (groups.sinAsignar.length) return { type: "sin-asignar" };
    return null;
  });
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const activePoints = useMemo(() => {
    if (!selection) return [];
    if (selection.type === "sin-asignar") return groups.sinAsignar;
    return groups.rutas.find((r) => r.id === selection.id)?.points ?? [];
  }, [selection, groups]);

  const activeRoutes = useMemo(() => {
    if (!selection || selection.type !== "ruta") return [];
    return routes.filter((r) => r.id === selection.id);
  }, [selection, routes]);

  if (points.length === 0) {
    return <MapaEnvios points={points} height={height} showLegend={false} />;
  }

  function selectRuta(id: string) {
    setSelection({ type: "ruta", id });
    setHighlightedId(null);
  }

  function selectSinAsignar() {
    setSelection({ type: "sin-asignar" });
    setHighlightedId(null);
  }

  return (
    <div className="grid min-h-0 lg:grid-cols-[300px_1fr]">
      <div
        className="max-h-[280px] overflow-y-auto border-b lg:max-h-none lg:border-b-0 lg:border-r"
        style={height ? { maxHeight: height } : undefined}
      >
        <div className="sticky top-0 z-10 border-b bg-card/95 px-3 py-2 backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Rutas del día
          </p>
        </div>

        <div className="p-2">
          {groups.rutas.length === 0 && (
            <p className="px-2 py-3 text-xs leading-relaxed text-muted-foreground">
              No hay rutas armadas este día. Creá una en{" "}
              <Link href="/admin/rutas" className="text-primary underline">
                Rutas
              </Link>{" "}
              para ver el recorrido por chofer.
            </p>
          )}

          <ul className="space-y-1">
            {groups.rutas.map((group) => {
              const active =
                selection?.type === "ruta" && selection.id === group.id;
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => selectRuta(group.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                      active
                        ? "bg-primary/10 ring-1 ring-primary/25"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        Ruta de {group.label}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {group.points.length} parada
                        {group.points.length === 1 ? "" : "s"}
                      </span>
                    </span>
                  </button>

                  {active && (
                    <ul className="mt-1 mb-2 space-y-0.5 border-l-2 ml-4 pl-2"
                      style={{ borderColor: group.color }}
                    >
                      {group.points.map((point) => {
                        const stopActive = highlightedId === point.id;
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
                                "flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted/50",
                                stopActive && "bg-primary/5",
                              )}
                            >
                              {point.orden != null && (
                                <span
                                  className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ backgroundColor: group.color }}
                                >
                                  {point.orden}
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-medium">
                                  {point.label}
                                </p>
                                {point.sublabel && (
                                  <p className="truncate text-[11px] text-muted-foreground">
                                    {point.sublabel}
                                  </p>
                                )}
                              </div>
                              <Link
                                href={`/admin/envios/${point.id}`}
                                className="shrink-0 rounded-md p-0.5 text-muted-foreground hover:text-primary"
                                title="Ver envío"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ChevronRight className="size-3.5" />
                              </Link>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>

          {groups.sinAsignar.length > 0 && (
            <div className={cn(groups.rutas.length > 0 && "mt-3 border-t pt-3")}>
              <button
                type="button"
                onClick={selectSinAsignar}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                  selection?.type === "sin-asignar"
                    ? "bg-muted ring-1 ring-border"
                    : "hover:bg-muted/60",
                )}
              >
                <span className="h-3 w-3 shrink-0 rounded-full bg-muted-foreground/35" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">Sin asignar</span>
                  <span className="text-[11px] text-muted-foreground">
                    {groups.sinAsignar.length} envío
                    {groups.sinAsignar.length === 1 ? "" : "s"}
                  </span>
                </span>
              </button>

              {selection?.type === "sin-asignar" && (
                <ul className="mt-1 space-y-0.5 pl-2">
                  {groups.sinAsignar.map((point) => {
                    const stopActive = highlightedId === point.id;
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
                            "flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted/50",
                            stopActive && "bg-primary/5",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium">
                              {point.label}
                            </p>
                            {point.sublabel && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {point.sublabel}
                              </p>
                            )}
                            {point.estado && (
                              <div className="mt-1">
                                <EstadoBadge estado={point.estado} />
                              </div>
                            )}
                          </div>
                          <Link
                            href={`/admin/envios/${point.id}`}
                            className="shrink-0 rounded-md p-0.5 text-muted-foreground hover:text-primary"
                            title="Ver envío"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ChevronRight className="size-3.5" />
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="min-h-[320px] lg:min-h-0">
        {activePoints.length === 0 ? (
          <div
            className="flex items-center justify-center bg-muted/20 p-6 text-center text-sm text-muted-foreground"
            style={{ height }}
          >
            Elegí una ruta o Sin asignar para ver el mapa
          </div>
        ) : (
          <MapaEnvios
            points={activePoints}
            routes={activeRoutes}
            height={height}
            showLegend={activeRoutes.length > 0}
            highlightedId={highlightedId}
            highlightedRouteId={
              selection?.type === "ruta" ? selection.id : null
            }
            onHighlight={setHighlightedId}
          />
        )}
      </div>
    </div>
  );
}
