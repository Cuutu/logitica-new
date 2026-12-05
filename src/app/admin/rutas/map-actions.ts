"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { rutaWhereLogistica } from "@/lib/tenant";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import { fetchRoadRouteForStops } from "@/lib/routing/route-road";
import { formatRoadDuration } from "@/lib/routing/osrm";
import { depositoStart, getDepositoLogistica } from "@/lib/logistica-deposito";
import { getMapaRutasHoy, type MapaRutasHoyData } from "@/lib/rutas/mapa-hoy";
import type { MapPoint } from "@/lib/map-utils";
import { fechaKeyDePlan, isDiaPlan } from "@/lib/asignacion/dia-plan";

/** Carga el mapa del día elegido (hoy o mañana) al abrir "Ver mapa". */
export async function loadMapaRutasHoy(dia: unknown = "hoy"): Promise<
  { ok: true; data: MapaRutasHoyData } | { ok: false }
> {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  if (!isDiaPlan(dia)) return { ok: false };
  const data = await getMapaRutasHoy(logisticaId, {
    fechaKey: fechaKeyDePlan(dia),
  });
  return { ok: true, data };
}

export async function loadRutaMapData(rutaId: string) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
    select: {
      id: true,
      envios: {
        orderBy: { orden: "asc" },
        select: {
          id: true,
          destinatario: true,
          direccion: true,
          lat: true,
          lng: true,
          estado: true,
          orden: true,
        },
      },
    },
  });

  if (!ruta) return { ok: false as const };

  const enviosConCoords = await ensureEnviosCoords(ruta.envios);

  const points: MapPoint[] = enviosConCoords
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({
      id: e.id,
      lat: e.lat!,
      lng: e.lng!,
      label: e.destinatario,
      sublabel: e.direccion,
      estado: e.estado,
      orden: e.orden ?? undefined,
    }));

  const orderedIds = enviosConCoords.map((e) => e.id);
  const stops = enviosConCoords
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({ id: e.id, lat: e.lat!, lng: e.lng! }));

  const roadRoute = await fetchRoadRouteForStops({
    start: depositoStart(await getDepositoLogistica(logisticaId)),
    stops,
    orderedIds,
  });

  return {
    ok: true as const,
    points,
    routeGeometry: roadRoute?.geometry ?? null,
    distanceKm: roadRoute ? roadRoute.distanceM / 1000 : null,
    durationLabel: roadRoute ? formatRoadDuration(roadRoute.durationS) : null,
  };
}
