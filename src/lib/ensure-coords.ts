import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import {
  coordsChangedEnough,
  resolveDeliveryCoords,
} from "@/lib/routing/delivery-coords";

type EnvioSinCoords = {
  id: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
};

/** Geocodifica envíos sin coords y corrige snap a autopista */
export async function ensureEnviosCoords<T extends EnvioSinCoords>(
  envios: T[],
): Promise<T[]> {
  const updated = [...envios];

  for (let i = 0; i < updated.length; i++) {
    const envio = updated[i];
    let lat = envio.lat;
    let lng = envio.lng;

    if (lat == null || lng == null) {
      const coords = await geocodeAddress(envio.direccion);
      if (!coords) continue;
      lat = coords.lat;
      lng = coords.lng;
    } else {
      const fixed = await resolveDeliveryCoords(lat, lng);
      lat = fixed.lat;
      lng = fixed.lng;
    }

    const changed =
      envio.lat == null ||
      envio.lng == null ||
      coordsChangedEnough(
        { lat: envio.lat!, lng: envio.lng! },
        { lat, lng },
      );

    if (changed) {
      await prisma.envio.update({
        where: { id: envio.id },
        data: { lat, lng },
      });
      updated[i] = { ...envio, lat, lng };
    }
  }

  return updated;
}
