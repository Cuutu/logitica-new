"use client";

import { useEffect, useMemo } from "react";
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
import { DEFAULT_MAP_CENTER } from "@/lib/map-utils";
import type { DemoDriver, DemoOrder } from "./types";

export type DemoRouteInfo = {
  driver: DemoDriver;
  stops: DemoOrder[];
  geometry: [number, number][];
  distanceKm: number;
  durationMin: number;
  moving: boolean;
  dashed: boolean;
};

type DemoMapInnerProps = {
  orders: DemoOrder[];
  routes: DemoRouteInfo[];
  focusedDriverId: string | null;
  highlightedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onSelectDriver: (driverId: string | null) => void;
  depot: { lat: number; lng: number; label: string };
  height?: number;
};

function makeIcon(
  color: string,
  label: string,
  highlighted: boolean,
  kind: "destino" | "chofer" | "depot" = "destino",
) {
  const size = kind === "chofer" ? 32 : highlighted ? 32 : 26;
  const display =
    kind === "chofer" ? "🚚" : kind === "depot" ? "■" : label;
  const radius = kind === "destino" ? "50%" : "8px";
  return L.divIcon({
    className: "",
    html: `<div style="
      background:${color};
      width:${size}px;height:${size}px;
      border-radius:${radius};
      border:2px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,.3);
      display:flex;align-items:center;justify-content:center;
      color:white;font-size:${kind === "chofer" ? 14 : 10}px;font-weight:700;
    ">${display}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function FitBounds({
  points,
  routes,
}: {
  points: { lat: number; lng: number }[];
  routes: DemoRouteInfo[];
}) {
  const map = useMap();
  useEffect(() => {
    const coords: [number, number][] = points.map((p) => [p.lat, p.lng]);
    for (const r of routes) {
      if (r.geometry.length) coords.push(...r.geometry);
    }
    if (coords.length === 0) return;
    if (coords.length === 1) {
      map.setView(coords[0]!, 14);
      return;
    }
    map.fitBounds(L.latLngBounds(coords), { padding: [28, 28] });
  }, [points, routes, map]);
  return null;
}

/** Posición estática del chofer: ~35% del path cuando está en calle. */
function choferPosition(geometry: [number, number][]): [number, number] {
  if (geometry.length === 0) return [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng];
  const idx = Math.min(
    geometry.length - 1,
    Math.floor(geometry.length * 0.35),
  );
  return geometry[idx]!;
}

export function DemoMapInner({
  orders,
  routes,
  focusedDriverId,
  highlightedOrderId,
  onSelectOrder,
  onSelectDriver,
  depot,
  height = 280,
}: DemoMapInnerProps) {
  const pending = orders.filter((o) => o.status === "pendiente");

  const allPoints = useMemo(() => {
    const pts: { lat: number; lng: number }[] = [
      { lat: depot.lat, lng: depot.lng },
    ];
    for (const r of routes) {
      for (const s of r.stops) pts.push({ lat: s.lat, lng: s.lng });
    }
    for (const p of pending) pts.push({ lat: p.lat, lng: p.lng });
    return pts;
  }, [depot, routes, pending]);

  return (
    <div
      className="relative isolate z-0 overflow-hidden"
      style={{ height }}
    >
      <MapContainer
        center={[DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng]}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={false}
        dragging
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; OpenStreetMap'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={allPoints} routes={routes} />

        {routes.map((route) => {
          const dim =
            focusedDriverId != null &&
            focusedDriverId !== route.driver.id;
          return (
            <Polyline
              key={route.driver.id}
              positions={route.geometry}
              pathOptions={{
                color: route.driver.color,
                weight: dim ? 3 : 5,
                opacity: dim ? 0.25 : 0.9,
                dashArray: route.dashed ? "8 8" : undefined,
              }}
              eventHandlers={{
                click: () =>
                  onSelectDriver(
                    focusedDriverId === route.driver.id
                      ? null
                      : route.driver.id,
                  ),
              }}
            />
          );
        })}

        {/* Chofer estático solo si salió a ruta — sin animación falsa */}
        {routes.map((route) => {
          if (!route.moving) return null;
          if (
            focusedDriverId &&
            focusedDriverId !== route.driver.id
          ) {
            return null;
          }
          const pos = choferPosition(route.geometry);
          return (
            <Marker
              key={`chofer-${route.driver.id}`}
              position={pos}
              icon={makeIcon(route.driver.color, "", false, "chofer")}
              zIndexOffset={2000}
            >
              <Popup>
                <strong>{route.driver.name}</strong>
                <p className="text-xs text-muted-foreground">En ruta</p>
              </Popup>
            </Marker>
          );
        })}

        <Marker
          position={[depot.lat, depot.lng]}
          icon={makeIcon("#05BA75", "", false, "depot")}
        >
          <Popup>
            <strong>{depot.label}</strong>
          </Popup>
        </Marker>

        {routes.flatMap((route) => {
          const dim =
            focusedDriverId != null &&
            focusedDriverId !== route.driver.id;
          return route.stops.map((stop) => {
            const hi = highlightedOrderId === stop.id;
            const done = stop.status === "entregado";
            return (
              <Marker
                key={stop.id}
                position={[stop.lat, stop.lng]}
                opacity={dim ? 0.35 : 1}
                icon={makeIcon(
                  done ? "#94a3b8" : route.driver.color,
                  String(stop.orden ?? ""),
                  hi,
                )}
                eventHandlers={{
                  click: () => onSelectOrder(stop.id),
                }}
              >
                <Popup>
                  <strong>
                    #{stop.id} · {stop.barrio}
                  </strong>
                  <p className="mt-1 text-xs">{stop.address}</p>
                </Popup>
              </Marker>
            );
          });
        })}

        {pending.map((o) => (
          <Marker
            key={o.id}
            position={[o.lat, o.lng]}
            icon={makeIcon(
              "#64748b",
              "·",
              highlightedOrderId === o.id,
            )}
            eventHandlers={{ click: () => onSelectOrder(o.id) }}
          >
            <Popup>
              <strong>
                #{o.id} · {o.barrio}
              </strong>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
