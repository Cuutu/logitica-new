"use client";

import dynamic from "next/dynamic";
import type { MapPoint } from "@/lib/map-utils";

type MapaEnviosProps = {
  points: MapPoint[];
  height?: string;
  showLegend?: boolean;
  showRoutePath?: boolean;
  /** Geometría por calles OSRM [lat, lng] */
  routeGeometry?: [number, number][];
  highlightedId?: string | null;
  onHighlight?: (id: string | null) => void;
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
