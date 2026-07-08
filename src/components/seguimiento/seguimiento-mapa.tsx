"use client";

import dynamic from "next/dynamic";
import type { SeguimientoMapa } from "@/lib/live-types";
import type { MapPoint } from "@/lib/map-utils";

const MapaEnvios = dynamic(
  () =>
    import("@/components/mapas/mapa-envios").then((m) => ({
      default: m.MapaEnvios,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="h-[240px] animate-pulse rounded-lg bg-muted/50" />
    ),
  },
);

function choferUpdatedLabel(iso: string) {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return "hace unos segundos";
  if (sec < 3600) return `hace ${Math.floor(sec / 60)} min`;
  return `hace ${Math.floor(sec / 3600)} h`;
}

export function SeguimientoMapaPanel({ mapa }: { mapa: SeguimientoMapa }) {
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
    <div className="surface-card mb-4 overflow-hidden p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold">Ubicación en vivo</h2>
        <p className="text-xs text-muted-foreground">
          {mapa.chofer
            ? `Repartidor actualizado ${choferUpdatedLabel(mapa.chofer.updatedAt)}`
            : "Tu pedido está en camino — ubicación del repartidor pronto"}
        </p>
      </div>
      <MapaEnvios
        points={points}
        height="240px"
        showLegend={false}
        showRoutePath={!!mapa.chofer}
      />
    </div>
  );
}
