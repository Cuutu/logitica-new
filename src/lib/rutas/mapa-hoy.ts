import { prisma } from "@/lib/prisma";
import { envioWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { dayRangeAr } from "@/lib/timezone-ar";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import {
  routeColorAt,
  type MapPoint,
  type MapRouteLayer,
} from "@/lib/map-utils";
import { fetchRoadRouteForStops } from "@/lib/routing/route-road";
import { depositoStart, getDepositoLogistica } from "@/lib/logistica-deposito";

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
  pendienteCount: number;
};

/**
 * Mapa de un día (hoy por defecto, o `fechaKey` YYYY-MM-DD en AR): puntos +
 * geometría por calle (OSRM). Fallback a línea recta punteada si el routing
 * falla. Incluye pendientes sin asignar para asignar desde el mapa.
 */
export async function getMapaRutasHoy(
  logisticaId: string,
  opts?: { fechaKey?: string },
): Promise<MapaRutasHoyData> {
  const [rutasRaw, pendientesRaw, deposito] = await Promise.all([
    prisma.ruta.findMany({
      where: {
        ...rutaWhereLogistica(logisticaId),
        fecha: opts?.fechaKey ? dayRangeAr(opts.fechaKey) : todayRange(),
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
    }),
    prisma.envio.findMany({
      where: {
        ...envioWhereLogistica(logisticaId),
        estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
        rutaId: null,
        lat: { not: null },
        lng: { not: null },
      },
      take: 300,
      select: {
        id: true,
        direccion: true,
        lat: true,
        lng: true,
        destinatario: true,
        estado: true,
      },
    }),
    getDepositoLogistica(logisticaId),
  ]);

  const start = depositoStart(deposito);
  const rutasConEnvios = rutasRaw.filter((r) => r.envios.length > 0);
  const allEnvios = [
    ...rutasConEnvios.flatMap((r) => r.envios),
    ...pendientesRaw,
  ];
  const withCoords = await ensureEnviosCoords(allEnvios);
  const coordsById = new Map(withCoords.map((e) => [e.id, e]));

  const choferIds = [...new Set(rutasConEnvios.map((r) => r.choferId))].sort();
  const colorByChofer = new Map(
    choferIds.map((id, i) => [id, routeColorAt(i)]),
  );

  const points: MapPoint[] = [];

  for (const e of pendientesRaw) {
    const c = coordsById.get(e.id) ?? e;
    if (c.lat == null || c.lng == null) continue;
    points.push({
      id: e.id,
      lat: c.lat,
      lng: c.lng,
      label: e.destinatario,
      sublabel: e.direccion,
      estado: e.estado,
    });
  }

  for (const ruta of rutasConEnvios) {
    const color = colorByChofer.get(ruta.choferId)!;
    const choferNombre = ruta.chofer.user.nombre;

    for (const e of ruta.envios) {
      const c = coordsById.get(e.id) ?? e;
      if (c.lat == null || c.lng == null) continue;
      points.push({
        id: e.id,
        lat: c.lat,
        lng: c.lng,
        label: e.destinatario,
        sublabel: e.direccion,
        estado: e.estado,
        orden: e.orden ?? undefined,
        routeColor: color,
        rutaId: ruta.id,
        choferNombre,
      });
    }
  }

  const routes: MapRouteLayer[] = await Promise.all(
    rutasConEnvios.map(async (ruta) => {
      const color = colorByChofer.get(ruta.choferId)!;
      const choferNombre = ruta.chofer.user.nombre;

      const stops = ruta.envios
        .map((e) => {
          const c = coordsById.get(e.id) ?? e;
          return c.lat != null && c.lng != null
            ? { id: e.id, lat: c.lat, lng: c.lng }
            : null;
        })
        .filter((e): e is { id: string; lat: number; lng: number } => e != null);

      const fallback = straightGeometry(stops);
      if (stops.length < 1) {
        return {
          id: ruta.id,
          color,
          label: choferNombre,
          geometry: fallback,
          dashed: true,
        };
      }

      const road = await fetchRoadRouteForStops({
        start,
        stops,
        orderedIds: stops.map((s) => s.id),
      });

      return {
        id: ruta.id,
        color,
        label: choferNombre,
        geometry:
          road?.geometry && road.geometry.length > 1
            ? road.geometry
            : fallback,
        dashed: !(road?.geometry && road.geometry.length > 1),
      };
    }),
  );

  return {
    points,
    routes: routes.filter((r) => r.geometry.length > 1),
    paradaCount: points.filter((p) => p.rutaId).length,
    choferCount: choferIds.length,
    pendienteCount: points.filter((p) => !p.rutaId).length,
  };
}
