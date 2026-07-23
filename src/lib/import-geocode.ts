import { prisma } from "@/lib/prisma";
import { assignZonaToEnvio } from "@/lib/zonas/assign";
import { resolveEnvioPlace } from "@/lib/envio/resolve-place";

async function backfillOneEnvio(id: string) {
  const envio = await prisma.envio.findUnique({
    where: { id },
    select: {
      id: true,
      direccion: true,
      barrio: true,
      localidad: true,
      lat: true,
      lng: true,
      zonaId: true,
      zonaManual: true,
      cliente: { select: { logisticaId: true } },
    },
  });
  if (!envio) return;

  const resolved = await resolveEnvioPlace({
    direccion: envio.direccion,
    lat: envio.lat,
    lng: envio.lng,
    barrio: envio.barrio,
    localidad: envio.localidad,
  });

  const data: {
    lat?: number;
    lng?: number;
    direccion?: string;
    barrio?: string | null;
    localidad?: string | null;
  } = {};

  if (resolved.lat != null && resolved.lng != null) {
    data.lat = resolved.lat;
    data.lng = resolved.lng;
  }
  if (resolved.direccion !== envio.direccion) {
    data.direccion = resolved.direccion;
  }
  if (resolved.barrio !== envio.barrio) {
    data.barrio = resolved.barrio;
  }
  if (resolved.localidad !== envio.localidad) {
    data.localidad = resolved.localidad;
  }

  if (Object.keys(data).length) {
    await prisma.envio.update({
      where: { id: envio.id },
      data,
    });
  }

  if (!envio.zonaManual) {
    await assignZonaToEnvio({
      envioId: envio.id,
      logisticaId: envio.cliente.logisticaId,
    });
  }
}

/** Geocodifica + resuelve barrio/localidad (await, para scripts). */
export async function backfillEnvioCoordsAwait(envioIds: string[]) {
  for (const id of envioIds) {
    try {
      await backfillOneEnvio(id);
    } catch (e) {
      console.error("[backfillEnvioCoords]", id, e);
    }
  }
}

/**
 * Geocodifica + resuelve barrio/localidad en background.
 * No bloquea el import.
 */
export function backfillEnvioCoords(envioIds: string[]) {
  if (!envioIds.length) return;
  void backfillEnvioCoordsAwait(envioIds);
}
