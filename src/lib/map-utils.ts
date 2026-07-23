import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_MAP_COLOR } from "@/lib/constants";

export { ESTADO_ENVIO_MAP_COLOR };

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  sublabel?: string;
  estado?: EstadoEnvio;
  orden?: number;
  kind?: "destino" | "chofer";
  /** Color de la ruta del chofer (hex) */
  routeColor?: string;
  rutaId?: string;
  choferNombre?: string;
};

/** Capa de ruta dibujada en el mapa (un chofer / una hoja). */
export type MapRouteLayer = {
  id: string;
  color: string;
  label: string;
  /** [lat, lng] — calles OSRM o línea entre paradas */
  geometry: [number, number][];
  dashed?: boolean;
};

/** Paleta distinta por chofer — contraste bueno sobre OSM. */
export const MAP_ROUTE_COLORS = [
  "#05BA75",
  "#2563eb",
  "#ea580c",
  "#db2777",
  "#0891b2",
  "#ca8a04",
  "#7c3aed",
  "#dc2626",
  "#0d9488",
  "#4f46e5",
] as const;

export function routeColorAt(index: number): string {
  return MAP_ROUTE_COLORS[index % MAP_ROUTE_COLORS.length]!;
}

export { DEFAULT_MAP_CENTER } from "@/lib/constants";
