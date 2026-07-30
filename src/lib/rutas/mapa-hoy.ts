import { prisma } from "@/lib/prisma";
import { envioWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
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
  pendienteCount: number;
};

/**
 * Mapa del día: puntos + líneas rectas entre paradas.
 * Incluye pendientes sin asignar para asignar desde mapa.
 */
export async function getMapaRutasHoy(
  logisticaId: string,
): Promise<MapaRutasHoyData> {
  const [rutasRaw, pendientesRaw] = await Promise.all([
    prisma.ruta.findMany({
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
  ]);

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
  const routes: MapRouteLayer[] = [];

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

    const enviosConCoords = ruta.envios
      .map((e) => {
        const c = coordsById.get(e.id) ?? e;
        return c.lat != null && c.lng != null
          ? { lat: c.lat, lng: c.lng }
          : null;
      })
      .filter((e): e is { lat: number; lng: number } => e != null);

    if (enviosConCoords.length >= 2) {
      routes.push({
        id: ruta.id,
        color,
        label: choferNombre,
        geometry: straightGeometry(enviosConCoords),
        dashed: true,
      });
    }
  }

  return {
    points,
    routes,
    paradaCount: points.filter((p) => p.rutaId).length,
    choferCount: choferIds.length,
    pendienteCount: points.filter((p) => !p.rutaId).length,
  };
}
