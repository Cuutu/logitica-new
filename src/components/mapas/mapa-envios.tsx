"use client";

import dynamic from "next/dynamic";
import type { MapPoint, MapRouteLayer } from "@/lib/map-utils";

type MapaEnviosProps = {
  points: MapPoint[];
  height?: string;
  showLegend?: boolean;
  showRoutePath?: boolean;
  routeGeometry?: [number, number][];
  routes?: MapRouteLayer[];
  highlightedId?: string | null;
  highlightedRouteId?: string | null;
  onHighlight?: (id: string | null) => void;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  /** Espacio inferior para toolbar de selección flotante (ficha mobile). */
  selectionToolbarActive?: boolean;
};

const MapaEnviosClient = dynamic(
  () =>
    import("./mapa-envios-client").then((m) => ({
      default: m.MapaEnviosClient,
    })),
  {
    ssr: false,
    loading: () => (
      <div
        className="animate-pulse rounded-lg border bg-muted/40"
        style={{ height: "400px" }}
      />
    ),
  },
);

export function MapaEnvios(props: MapaEnviosProps) {
  return <MapaEnviosClient {...props} />;
}
