import { prisma } from "@/lib/prisma";
import { geocodeAddressFast } from "@/lib/geocoding";

type EnvioSinCoords = {
  id: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
};

/**
 * Solo completa envíos SIN coords.
 * Usa geocode rápido (sin OSRM) para no perder puntos si el router cae.
 */
export async function ensureEnviosCoords<T extends EnvioSinCoords>(
  envios: T[],
): Promise<T[]> {
  const updated = [...envios];

  for (let i = 0; i < updated.length; i++) {
    const envio = updated[i]!;
    if (envio.lat != null && envio.lng != null) continue;
    if (!envio.direccion?.trim()) continue;

    const coords = await geocodeAddressFast(envio.direccion);
    if (!coords) continue;

    await prisma.envio.update({
      where: { id: envio.id },
      data: { lat: coords.lat, lng: coords.lng },
    });
    updated[i] = { ...envio, lat: coords.lat, lng: coords.lng };
  }

  return updated;
}
