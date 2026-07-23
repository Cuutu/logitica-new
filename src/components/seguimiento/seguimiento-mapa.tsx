"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { SeguimientoMapa } from "@/lib/live-types";
import type { MapPoint } from "@/lib/map-utils";
import { cn } from "@/lib/utils";

const MAP_HEIGHT = "min(46dvh, 340px)";

const MapaEnvios = dynamic(
  () =>
    import("@/components/mapas/mapa-envios").then((m) => ({
      default: m.MapaEnvios,
    })),
  {
    ssr: false,
    loading: () => (
      <div
        className="animate-pulse rounded-[1.35rem] bg-white/[0.04]"
        style={{ height: MAP_HEIGHT }}
      />
    ),
  },
);

function choferUpdatedLabel(iso: string) {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return "hace unos segundos";
  if (sec < 3600) return `hace ${Math.floor(sec / 60)} min`;
  return `hace ${Math.floor(sec / 3600)} h`;
}

export function SeguimientoMapaPanel({
  mapa,
  overlay,
  className,
}: {
  mapa: SeguimientoMapa;
  overlay?: ReactNode;
  className?: string;
}) {
  const points: MapPoint[] = [
    {
      id: "destino",
      lat: mapa.destino.lat,
      lng: mapa.destino.lng,
      label: mapa.destino.label,
      sublabel: mapa.destino.sublabel,
      estado: "EN_CAMINO",
      kind: "destino",
    },
  ];

  if (mapa.chofer) {
    points.push({
      id: "chofer",
      lat: mapa.chofer.lat,
      lng: mapa.chofer.lng,
      label: mapa.chofer.label,
      sublabel: "Repartidor",
      kind: "chofer",
    });
  }

  return (
    <section
      className={cn(
        "relative shrink-0 overflow-hidden rounded-[1.35rem]",
        "border border-white/12 bg-white/[0.04] shadow-[0_20px_50px_-28px_rgba(0,0,0,0.85)]",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex p-2.5">
        <span className="rounded-full border border-white/12 bg-black/50 px-2.5 py-1 text-[10px] font-medium text-white/70 backdrop-blur-md">
          {mapa.chofer
            ? `Repartidor · ${choferUpdatedLabel(mapa.chofer.updatedAt)}`
            : "Mapa · esperando tu turno"}
        </span>
      </div>

      <div
        className={cn(
          "[&>div]:space-y-0",
          "[&_.rounded-lg]:rounded-none [&_.border]:border-0",
        )}
      >
        <MapaEnvios
          points={points}
          height={MAP_HEIGHT}
          showLegend={false}
          showRoutePath={!!mapa.chofer}
        />
      </div>

      {overlay ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pb-2 pt-16">
          <div className="pointer-events-auto rounded-2xl border border-white/14 bg-black/55 p-3 shadow-lg shadow-black/40 backdrop-blur-2xl supports-[backdrop-filter]:bg-black/42">
            {overlay}
          </div>
        </div>
      ) : null}
    </section>
  );
}
