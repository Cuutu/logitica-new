"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import type { DemoDriver, DemoOrder } from "./types";
import { DEMO_DEPOT } from "./mock-data";
import { haversineM } from "./route-geometry";
import type { DemoRouteInfo } from "./DemoMapInner";

type LiveMapProps = {
  orders: DemoOrder[];
  drivers: DemoDriver[];
  focusedDriverId: string | null;
  highlightedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onSelectDriver: (driverId: string | null) => void;
  compact?: boolean;
};

const OSRM_BASE =
  (typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_OSRM_URL?.replace(/\/$/, "")) ||
  "https://router.project-osrm.org";

const routeCache = new Map<
  string,
  { geometry: [number, number][]; distanceKm: number; durationMin: number }
>();

function cacheKey(driverId: string, stops: DemoOrder[]) {
  return `${driverId}::${stops
    .map((s) => `${s.id}:${s.orden}`)
    .join("|")}`;
}

function straightGeometry(
  points: { lat: number; lng: number }[],
): [number, number][] {
  return points.map((p) => [p.lat, p.lng]);
}

async function fetchOsrmClient(
  points: { lat: number; lng: number }[],
): Promise<{
  geometry: [number, number][];
  distanceKm: number;
  durationMin: number;
} | null> {
  if (points.length < 2) return null;
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const radiuses = points.map((_, i) => (i === 0 ? 500 : 80)).join(";");
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&radiuses=${radiuses}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      code: string;
      routes?: {
        distance: number;
        duration: number;
        geometry?: { coordinates: [number, number][] };
      }[];
    };
    const route = data.routes?.[0];
    if (data.code !== "Ok" || !route?.geometry?.coordinates?.length) {
      return null;
    }
    return {
      geometry: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMin: Math.max(1, Math.round(route.duration / 60)),
    };
  } catch {
    return null;
  }
}

function fallbackStats(points: { lat: number; lng: number }[]) {
  let m = 0;
  for (let i = 1; i < points.length; i++) {
    m += haversineM(points[i - 1]!, points[i]!);
  }
  const road = m * 1.3;
  return {
    distanceKm: Math.round((road / 1000) * 10) / 10,
    durationMin: Math.max(3, Math.round((road / 1000 / 22) * 60)),
  };
}

const DemoMapInner = dynamic(
  () =>
    import("./DemoMapInner").then((m) => ({ default: m.DemoMapInner })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[220px] items-center justify-center bg-muted/30 text-xs text-muted-foreground">
        Cargando mapa…
      </div>
    ),
  },
);

export function LiveMap({
  orders,
  drivers,
  focusedDriverId,
  highlightedOrderId,
  onSelectOrder,
  onSelectDriver,
  compact = false,
}: LiveMapProps) {
  const [routeGeoms, setRouteGeoms] = useState<
    Record<
      string,
      {
        geometry: [number, number][];
        distanceKm: number;
        durationMin: number;
        dashed: boolean;
      }
    >
  >({});
  const fetchGen = useRef(0);

  const driverStops = useMemo(
    () =>
      drivers.map((driver) => ({
        driver,
        stops: orders
          .filter(
            (o) =>
              o.driverId === driver.id &&
              (o.status === "asignado" ||
                o.status === "en_camino" ||
                o.status === "entregado"),
          )
          .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
      })),
    [drivers, orders],
  );

  useEffect(() => {
    const gen = ++fetchGen.current;
    let cancelled = false;

    async function load() {
      const next: typeof routeGeoms = {};
      await Promise.all(
        driverStops.map(async ({ driver, stops }) => {
          if (stops.length === 0) return;
          const key = cacheKey(driver.id, stops);
          const cached = routeCache.get(key);
          if (cached) {
            next[driver.id] = { ...cached, dashed: false };
            return;
          }
          const waypoints = [
            { lat: DEMO_DEPOT.lat, lng: DEMO_DEPOT.lng },
            ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
          ];
          const osrm = await fetchOsrmClient(waypoints);
          if (cancelled || gen !== fetchGen.current) return;
          if (osrm) {
            routeCache.set(key, osrm);
            next[driver.id] = { ...osrm, dashed: false };
          } else {
            next[driver.id] = {
              geometry: straightGeometry(waypoints),
              ...fallbackStats(waypoints),
              dashed: true,
            };
          }
        }),
      );
      if (!cancelled && gen === fetchGen.current) setRouteGeoms(next);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [driverStops]);

  const routes: DemoRouteInfo[] = useMemo(
    () =>
      driverStops
        .filter(({ stops }) => stops.length > 0)
        .map(({ driver, stops }) => {
          const geom = routeGeoms[driver.id];
          return {
            driver,
            stops,
            geometry:
              geom?.geometry ??
              straightGeometry([DEMO_DEPOT, ...stops]),
            distanceKm: geom?.distanceKm ?? 0,
            durationMin: geom?.durationMin ?? 0,
            moving: stops.some((s) => s.status === "en_camino"),
            dashed: geom?.dashed ?? true,
          };
        }),
    [driverStops, routeGeoms],
  );

  const summary = focusedDriverId
    ? routes.find((r) => r.driver.id === focusedDriverId)
    : (routes.find((r) => r.moving) ?? routes[0]);

  return (
    <div>
      <DemoMapInner
        orders={orders}
        routes={routes}
        focusedDriverId={focusedDriverId}
        highlightedOrderId={highlightedOrderId}
        onSelectOrder={onSelectOrder}
        onSelectDriver={onSelectDriver}
        depot={DEMO_DEPOT}
        height={compact ? 220 : 320}
      />

      {!compact && summary ? (
        <div className="space-y-2 border-t px-3 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {routes.map((r) => (
              <button
                key={r.driver.id}
                type="button"
                onClick={() =>
                  onSelectDriver(
                    focusedDriverId === r.driver.id ? null : r.driver.id,
                  )
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                  focusedDriverId === r.driver.id
                    ? "border-primary/40 bg-primary/10"
                    : "border-transparent bg-muted text-muted-foreground",
                )}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ background: r.driver.color }}
                />
                {r.driver.name}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {summary.driver.name}: {summary.stops.length} paradas
            {summary.distanceKm > 0
              ? ` · ${summary.distanceKm} km · ~${summary.durationMin} min`
              : ""}
            {summary.dashed ? " · aprox." : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
