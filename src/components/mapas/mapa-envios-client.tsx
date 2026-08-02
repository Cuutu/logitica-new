"use client";

import { useCallback, useEffect, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
  useMapEvents,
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
import {
  MapMarkerBottomSheet,
  MapMarkerDesktopPopover,
} from "@/components/mapas/mapa-marker-detail";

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
  selectionToolbarActive?: boolean;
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
  const boundsKey = [
    points.map((p) => `${p.id}:${p.lat},${p.lng}`).join("|"),
    routeGeometry?.map((c) => c.join(",")).join("|") ?? "",
    (routes ?? [])
      .map((r) => `${r.id}:${r.geometry.map((c) => c.join(",")).join(";")}`)
      .join("|"),
  ].join("::");

  useEffect(() => {
    if (points.length === 0) return;

    const coords: [number, number][] = points.map((p) => [p.lat, p.lng]);
    if (routeGeometry?.length) coords.push(...routeGeometry);
    for (const r of routes ?? []) {
      if (r.geometry.length) coords.push(...r.geometry);
    }

    if (coords.length === 1) {
      map.setView(coords[0]!, 14);
      return;
    }

    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [48, 48] });
    // boundsKey captura la geometría; evita re-fit por arrays nuevos cada render.
  }, [boundsKey, map]);

  return null;
}

function MapInstanceBridge({ onMap }: { onMap: (map: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onMap(map);
  }, [map, onMap]);
  return null;
}

function MapBackgroundClose({ onClose }: { onClose: () => void }) {
  useMapEvents({
    click: () => onClose(),
  });
  return null;
}

function makeIcon(
  color: string,
  label: string,
  emphasized: boolean,
  kind: "destino" | "chofer" = "destino",
) {
  const size = kind === "chofer" ? (emphasized ? 38 : 32) : emphasized ? 36 : 28;
  const fontSize =
    kind === "chofer" ? (emphasized ? 16 : 14) : emphasized ? 12 : 11;
  const display = kind === "chofer" ? "🚚" : label;
  const ring = emphasized
    ? `box-shadow:0 0 0 3px ${color}55,0 0 0 6px ${color}22,0 4px 14px rgba(0,0,0,.4);transform:scale(1.06);`
    : `box-shadow:0 2px 6px rgba(0,0,0,.30);`;
  return L.divIcon({
    className: "",
    html: `<div style="
      background:${color};
      width:${size}px;height:${size}px;
      border-radius:${kind === "chofer" ? "8px" : "50%"};
      border:2px solid white;
      ${ring}
      display:flex;align-items:center;justify-content:center;
      color:white;font-size:${fontSize}px;font-weight:700;
      transition:transform .15s ease,box-shadow .15s ease;
    ">${display}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function clampPopover(
  x: number,
  y: number,
  containerW: number,
  containerH: number,
) {
  const halfW = 160;
  const popH = 220;
  const left = Math.min(Math.max(x, halfW + 8), containerW - halfW - 8);
  const top = Math.min(Math.max(y, popH + 8), containerH - 8);
  return { left, top };
}

function pointCanSelect(
  point: MapPoint,
  hasToggle: boolean,
): boolean {
  return (
    hasToggle &&
    point.kind !== "chofer" &&
    (point.estado === "PENDIENTE" ||
      point.estado === "REPROGRAMADO" ||
      point.estado === "ASIGNADO")
  );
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
  selectionToolbarActive = false,
}: MapaEnviosProps) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ left: number; top: number } | null>(
    null,
  );

  const validPoints = points.filter((p) => p.lat != null && p.lng != null);
  const routePoints = showRoutePath
    ? [...validPoints].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
    : [];
  const singleRoadPath =
    routeGeometry && routeGeometry.length > 1 ? routeGeometry : null;
  const multiRoutes = (routes ?? []).filter((r) => r.geometry.length > 1);
  const detailPoint = detailId
    ? (validPoints.find((p) => p.id === detailId) ?? null)
    : null;
  const hasToggle = Boolean(onToggleSelect);

  const handleMapReady = useCallback((map: L.Map) => {
    setMapInstance(map);
  }, []);

  const closeDetail = useCallback(() => {
    setDetailId(null);
  }, []);

  useEffect(() => {
    if (!detailPoint || !mapInstance) {
      setPopoverPos((prev) => (prev == null ? prev : null));
      return;
    }

    const lat = detailPoint.lat;
    const lng = detailPoint.lng;

    const update = () => {
      const container = mapInstance.getContainer();
      const pt = mapInstance.latLngToContainerPoint([lat, lng]);
      const next = clampPopover(
        pt.x,
        pt.y,
        container.clientWidth,
        container.clientHeight,
      );
      setPopoverPos((prev) =>
        prev && prev.left === next.left && prev.top === next.top ? prev : next,
      );
    };

    update();
    mapInstance.on("moveend", update);
    mapInstance.on("zoomend", update);
    mapInstance.on("resize", update);
    return () => {
      mapInstance.off("moveend", update);
      mapInstance.off("zoomend", update);
      mapInstance.off("resize", update);
    };
  }, [detailPoint, mapInstance]);

  useEffect(() => {
    if (!detailId) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDetail();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailId, closeDetail]);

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
          className="tukit-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapInstanceBridge onMap={handleMapReady} />
          <MapBackgroundClose onClose={closeDetail} />
          <FitBounds
            points={validPoints}
            routeGeometry={singleRoadPath ?? undefined}
            routes={multiRoutes}
          />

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
                  opacity: dimmed ? 0.28 : 0.92,
                  dashArray: route.dashed ? "8 10" : undefined,
                  lineCap: "round",
                  lineJoin: "round",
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
            const selected = selectedIds?.has(point.id) ?? false;
            const isDetail = detailId === point.id;
            const highlighted = highlightedId === point.id;
            const isChofer = point.kind === "chofer";
            const dimmedByRoute =
              highlightedRouteId != null &&
              point.rutaId != null &&
              point.rutaId !== highlightedRouteId;
            const dimmedByDetail =
              detailId != null && !isDetail && !selected;
            const color = isChofer
              ? "#0d9488"
              : point.routeColor ??
                ESTADO_ENVIO_MAP_COLOR[point.estado ?? "PENDIENTE"];
            const canSelect = pointCanSelect(point, hasToggle);
            const emphasized = isDetail || selected || highlighted;

            return (
              <Marker
                key={point.id}
                position={[point.lat, point.lng]}
                opacity={dimmedByRoute ? 0.35 : dimmedByDetail ? 0.55 : 1}
                icon={makeIcon(
                  color,
                  selected ? "✓" : String(point.orden ?? ""),
                  emphasized,
                  point.kind ?? "destino",
                )}
                zIndexOffset={
                  isChofer
                    ? 1000
                    : isDetail || selected || highlighted
                      ? 600
                      : 0
                }
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e.originalEvent);
                    setDetailId(point.id);
                    if (canSelect) {
                      onToggleSelect?.(point.id);
                      return;
                    }
                    onHighlight?.(
                      highlightedId === point.id ? null : point.id,
                    );
                  },
                }}
              />
            );
          })}
        </MapContainer>

        {detailPoint ? (
          <>
            <MapMarkerBottomSheet
              point={detailPoint}
              selected={selectedIds?.has(detailPoint.id) ?? false}
              onClose={closeDetail}
              liftForToolbar={selectionToolbarActive}
            />
            {popoverPos ? (
              <MapMarkerDesktopPopover
                point={detailPoint}
                selected={selectedIds?.has(detailPoint.id) ?? false}
                onClose={closeDetail}
                left={popoverPos.left}
                top={popoverPos.top}
              />
            ) : null}
          </>
        ) : null}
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
