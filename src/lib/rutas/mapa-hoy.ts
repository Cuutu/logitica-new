import { prisma } from "@/lib/prisma";
import { rutaWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import {
  depositoStart,
  getDepositoLogistica,
} from "@/lib/logistica-deposito";
import { fetchRoadRouteForStops } from "@/lib/routing/route-road";
import {
  routeColorAt,
  type MapPoint,
  type MapRouteLayer,
} from "@/lib/map-utils";

function straightGeometry(
  stops: { lat: number; lng: number }[],
): [number, number][] {
  return stops.map((s) => [s.lat, s.lng] as [number, number]);
}

export type MapaRutasHoyData = {
  points: MapPoint[];
  routes: MapRouteLayer[];
  paradaCount: number;
  choferCount: number;
};

/** Envíos de hoy asignados a choferes (rutas del día), con color por chofer. */
export async function getMapaRutasHoy(
  logisticaId: string,
): Promise<MapaRutasHoyData> {
  const rutasRaw = await prisma.ruta.findMany({
    where: {
      ...rutaWhereLogistica(logisticaId),
      fecha: todayRange(),
    },
    include: {
      chofer: { include: { user: { select: { nombre: true } } } },
      envios: {
        orderBy: { orden: "asc" },
        select: {
          id: true,
          direccion: true,
          lat: true,
          lng: true,
          destinatario: true,
          estado: true,
          orden: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const rutasConEnvios = rutasRaw.filter((r) => r.envios.length > 0);
  const allEnvios = rutasConEnvios.flatMap((r) => r.envios);
  const withCoords = await ensureEnviosCoords(allEnvios);
  const coordsById = new Map(withCoords.map((e) => [e.id, e]));

  const choferIds = [...new Set(rutasConEnvios.map((r) => r.choferId))].sort();
  const colorByChofer = new Map(
    choferIds.map((id, i) => [id, routeColorAt(i)]),
  );
  const deposito = depositoStart(await getDepositoLogistica(logisticaId));

  const points: MapPoint[] = [];
  const prepared: {
    rutaId: string;
    color: string;
    choferNombre: string;
    envios: { id: string; lat: number; lng: number }[];
  }[] = [];

  for (const ruta of rutasConEnvios) {
    const color = colorByChofer.get(ruta.choferId)!;
    const choferNombre = ruta.chofer.user.nombre;
    const envios = ruta.envios
      .map((e) => coordsById.get(e.id) ?? e)
      .filter(
        (e): e is typeof e & { lat: number; lng: number } =>
          e.lat != null && e.lng != null,
      );

    for (const e of envios) {
      points.push({
        id: e.id,
        lat: e.lat,
        lng: e.lng,
        label: e.destinatario,
        sublabel: e.direccion,
        estado: e.estado,
        orden: e.orden ?? undefined,
        routeColor: color,
        rutaId: ruta.id,
        choferNombre,
      });
    }

    if (envios.length >= 2) {
      prepared.push({
        rutaId: ruta.id,
        color,
        choferNombre,
        envios: envios.map((e) => ({ id: e.id, lat: e.lat, lng: e.lng })),
      });
    }
  }

  const routes: MapRouteLayer[] = await Promise.all(
    prepared.map(async ({ rutaId, color, choferNombre, envios }) => {
      const fallback: MapRouteLayer = {
        id: rutaId,
        color,
        label: choferNombre,
        geometry: straightGeometry(envios),
        dashed: true,
      };

      const orderedIds = envios.map((e) => e.id);

      try {
        const road = await fetchRoadRouteForStops({
          start: deposito,
          stops: envios,
          orderedIds,
        });

        if (road?.geometry?.length) {
          return {
            id: rutaId,
            color,
            label: choferNombre,
            geometry: road.geometry,
            dashed: false,
          } satisfies MapRouteLayer;
        }
      } catch {
        /* fallback abajo */
      }

      return fallback;
    }),
  );

  return {
    points,
    routes,
    paradaCount: points.length,
    choferCount: choferIds.length,
  };
}
