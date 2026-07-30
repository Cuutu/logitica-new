"use client";

import { useEffect } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  DEFAULT_MAP_CENTER,
  ESTADO_ENVIO_MAP_COLOR,
  type MapPoint,
  type MapRouteLayer,
} from "@/lib/map-utils";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";

type MapaEnviosProps = {
  points: MapPoint[];
  height?: string;
  showLegend?: boolean;
  showRoutePath?: boolean;
  /** Una sola ruta (detalle de ruta) */
  routeGeometry?: [number, number][];
  /** Varias rutas del día (mapa admin) */
  routes?: MapRouteLayer[];
  highlightedId?: string | null;
  highlightedRouteId?: string | null;
  onHighlight?: (id: string | null) => void;
  /** IDs seleccionados para asignación desde mapa */
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
};

function FitBounds({
  points,
  routeGeometry,
  routes,
}: {
  points: MapPoint[];
  routeGeometry?: [number, number][];
  routes?: MapRouteLayer[];
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;

    const coords: [number, number][] = points.map((p) => [p.lat, p.lng]);
    if (routeGeometry?.length) coords.push(...routeGeometry);
    for (const r of routes ?? []) {
      if (r.geometry.length) coords.push(...r.geometry);
    }

    if (coords.length === 1) {
      map.setView(coords[0], 14);
      return;
    }

    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [48, 48] });
  }, [points, routeGeometry, routes, map]);

  return null;
}

function FlyToHighlight({
  points,
  highlightedId,
}: {
  points: MapPoint[];
  highlightedId?: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!highlightedId) return;
    const point = points.find((p) => p.id === highlightedId);
    if (!point) return;
    map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 15), {
      duration: 0.4,
    });
  }, [highlightedId, points, map]);

  return null;
}

function makeIcon(
  color: string,
  label: string,
  highlighted: boolean,
  kind: "destino" | "chofer" = "destino",
) {
  const size = kind === "chofer" ? (highlighted ? 38 : 32) : highlighted ? 34 : 28;
  const fontSize = kind === "chofer" ? (highlighted ? 16 : 14) : highlighted ? 12 : 11;
  const display = kind === "chofer" ? "🚚" : label;
  return L.divIcon({
    className: "",
    html: `<div style="
      background:${color};
      width:${size}px;height:${size}px;
      border-radius:${kind === "chofer" ? "8px" : "50%"};
      border:${highlighted ? "3px" : "2px"} solid white;
      box-shadow:0 ${highlighted ? "4px 12px" : "2px 6px"} rgba(0,0,0,.${highlighted ? "35" : "30"});
      display:flex;align-items:center;justify-content:center;
      color:white;font-size:${fontSize}px;font-weight:700;
      transition:all .15s ease;
    ">${display}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function MapaEnviosClient({
  points,
  height = "400px",
  showLegend = true,
  showRoutePath = false,
  routeGeometry,
  routes,
  highlightedId,
  highlightedRouteId,
  onHighlight,
  selectedIds,
  onToggleSelect,
}: MapaEnviosProps) {
  const validPoints = points.filter((p) => p.lat != null && p.lng != null);
  const routePoints = showRoutePath
    ? [...validPoints].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
    : [];
  const singleRoadPath =
    routeGeometry && routeGeometry.length > 1 ? routeGeometry : null;
  const multiRoutes = (routes ?? []).filter((r) => r.geometry.length > 1);

  if (validPoints.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground"
        style={{ height }}
      >
        Sin coordenadas — se geocodifican al abrir la ruta o al crear el envío
      </div>
    );
  }

  const estados = [
    ...new Set(validPoints.map((p) => p.estado).filter(Boolean)),
  ] as EstadoEnvio[];

  const center: [number, number] =
    validPoints.length === 1
      ? [validPoints[0].lat, validPoints[0].lng]
      : [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng];

  const showRouteLegend = multiRoutes.length > 0;

  return (
    <div className="space-y-2">
      <div
        className="relative isolate z-0 overflow-hidden rounded-lg border lg:rounded-none lg:border-0"
        style={{ height }}
      >
        <MapContainer
          center={center}
          zoom={12}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds
            points={validPoints}
            routeGeometry={singleRoadPath ?? undefined}
            routes={multiRoutes}
          />
          <FlyToHighlight points={validPoints} highlightedId={highlightedId} />

          {multiRoutes.map((route) => {
            const dimmed =
              highlightedRouteId != null && highlightedRouteId !== route.id;
            return (
              <Polyline
                key={route.id}
                positions={route.geometry}
                pathOptions={{
                  color: route.color,
                  weight: dimmed ? 3 : 5,
                  opacity: dimmed ? 0.25 : 0.9,
                  dashArray: route.dashed ? "8 8" : undefined,
                }}
              />
            );
          })}

          {!multiRoutes.length &&
            (singleRoadPath ? (
              <Polyline
                positions={singleRoadPath}
                pathOptions={{
                  color: "#0f766e",
                  weight: 4,
                  opacity: 0.85,
                }}
              />
            ) : (
              showRoutePath &&
              routePoints.length > 1 && (
                <Polyline
                  positions={routePoints.map(
                    (p) => [p.lat, p.lng] as [number, number],
                  )}
                  pathOptions={{
                    color: "#94a3b8",
                    weight: 2,
                    opacity: 0.5,
                    dashArray: "8 8",
                  }}
                />
              )
            ))}

          {validPoints.map((point) => {
            const highlighted = highlightedId === point.id;
            const selected = selectedIds?.has(point.id) ?? false;
            const isChofer = point.kind === "chofer";
            const dimmed =
              highlightedRouteId != null &&
              point.rutaId != null &&
              point.rutaId !== highlightedRouteId;
            const color = isChofer
              ? "#0d9488"
              : selected
                ? "#111827"
                : point.routeColor ??
                  ESTADO_ENVIO_MAP_COLOR[point.estado ?? "PENDIENTE"];
            const canSelect =
              Boolean(onToggleSelect) &&
              !isChofer &&
              (point.estado === "PENDIENTE" ||
                point.estado === "REPROGRAMADO" ||
                point.estado === "ASIGNADO");
            return (
              <Marker
                key={point.id}
                position={[point.lat, point.lng]}
                opacity={dimmed ? 0.35 : 1}
                icon={makeIcon(
                  color,
                  selected ? "✓" : String(point.orden ?? ""),
                  highlighted || selected,
                  point.kind ?? "destino",
                )}
                zIndexOffset={
                  isChofer ? 1000 : selected || highlighted ? 500 : 0
                }
                eventHandlers={{
                  click: () => {
                    if (canSelect) {
                      onToggleSelect?.(point.id);
                      return;
                    }
                    onHighlight?.(
                      highlightedId === point.id ? null : point.id,
                    );
                  },
                }}
              >
                {point.label && (
                  <Popup>
                    <strong>{point.label}</strong>
                    {point.choferNombre && (
                      <p className="mt-1 text-xs font-medium" style={{ color }}>
                        {point.choferNombre}
                      </p>
                    )}
                    {point.sublabel && (
                      <p className="mt-1 text-xs">{point.sublabel}</p>
                    )}
                    {isChofer && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Chofer en ruta
                      </p>
                    )}
                  </Popup>
                )}
              </Marker>
            );
          })}
        </MapContainer>
      </div>
      {showLegend && (
        <div className="flex flex-wrap gap-3 px-1 text-xs">
          {showRouteLegend
            ? multiRoutes.map((route) => (
                <span key={route.id} className="flex items-center gap-1.5">
                  <span
                    className="h-1 w-4 rounded-full"
                    style={{ backgroundColor: route.color }}
                  />
                  {route.label}
                  {route.dashed ? " · aprox." : ""}
                </span>
              ))
            : null}
          {!showRouteLegend &&
            validPoints.some((p) => p.kind === "chofer") && (
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm bg-teal-600" />
                Chofer
              </span>
            )}
          {!showRouteLegend &&
            estados.map((estado) => (
              <span key={estado} className="flex items-center gap-1.5">
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: ESTADO_ENVIO_MAP_COLOR[estado] }}
                />
                {ESTADO_ENVIO_LABELS[estado]}
              </span>
            ))}
        </div>
      )}
    </div>
  );
}
