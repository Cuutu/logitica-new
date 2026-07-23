"use client";

import { useState, useTransition } from "react";
import { Map, Loader2 } from "lucide-react";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadRutaMapData } from "@/app/admin/rutas/map-actions";
import type { MapPoint } from "@/lib/map-utils";

type Props = {
  rutaId: string;
  /** Puntos con coords ya guardadas (sin geocode en SSR). */
  initialPoints: MapPoint[];
};

export function RutaDetailMapPanel({ rutaId, initialPoints }: Props) {
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState(initialPoints);
  const [routeGeometry, setRouteGeometry] = useState<[number, number][] | null>(
    null,
  );
  const [meta, setMeta] = useState<{
    distanceKm: number | null;
    durationLabel: string | null;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const [loadedHeavy, setLoadedHeavy] = useState(false);

  function openMap() {
    setOpen(true);
    if (loadedHeavy) return;

    startTransition(async () => {
      const data = await loadRutaMapData(rutaId);
      if (data.ok) {
        setPoints(data.points);
        setRouteGeometry(data.routeGeometry);
        setMeta({
          distanceKm: data.distanceKm,
          durationLabel: data.durationLabel,
        });
        setLoadedHeavy(true);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openMap())}
          className={cn(
            buttonVariants({ variant: open ? "secondary" : "outline", size: "sm" }),
            "gap-1.5",
          )}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Map className="size-4" aria-hidden />
          )}
          {open ? "Ocultar mapa" : "Ver mapa"}
        </button>
        {meta?.distanceKm != null ? (
          <p className="text-xs text-muted-foreground">
            Por calles:{" "}
            <span className="font-medium text-foreground tabular-nums">
              {meta.distanceKm.toFixed(1)} km
            </span>
            {meta.durationLabel ? ` · ${meta.durationLabel}` : null}
          </p>
        ) : null}
      </div>

      {open ? (
        <div className="surface-card overflow-hidden">
          {pending && points.length === 0 ? (
            <div className="flex h-[280px] items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Preparando mapa…
            </div>
          ) : points.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Sin coordenadas para mostrar el mapa.
            </p>
          ) : (
            <MapaEnvios
              points={points}
              height="360px"
              showRoutePath={!routeGeometry?.length}
              routeGeometry={routeGeometry ?? undefined}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
