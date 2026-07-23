import { prisma } from "@/lib/prisma";
import { detectZonaId, type ZonaMatchable } from "@/lib/zonas/detect";

export async function loadZonasLogistica(
  logisticaId: string,
): Promise<ZonaMatchable[]> {
  return prisma.zona.findMany({
    where: { logisticaId, activo: true },
    orderBy: { orden: "asc" },
    select: {
      id: true,
      nombre: true,
      matchKeys: true,
      orden: true,
      activo: true,
    },
  });
}

/** Asigna zona automática si no es manual. */
export async function assignZonaToEnvio(input: {
  envioId: string;
  logisticaId: string;
  force?: boolean;
}): Promise<string | null> {
  const envio = await prisma.envio.findFirst({
    where: {
      id: input.envioId,
      cliente: { logisticaId: input.logisticaId },
    },
    select: {
      id: true,
      direccion: true,
      lat: true,
      lng: true,
      zonaId: true,
      zonaManual: true,
    },
  });
  if (!envio) return null;
  if (envio.zonaManual && !input.force) return envio.zonaId;

  const zonas = await loadZonasLogistica(input.logisticaId);
  const zonaId = await detectZonaId({
    direccion: envio.direccion,
    lat: envio.lat,
    lng: envio.lng,
    zonas,
  });

  if (zonaId !== envio.zonaId) {
    await prisma.envio.update({
      where: { id: envio.id },
      data: {
        zonaId,
        ...(input.force ? { zonaManual: false } : {}),
      },
    });
  }

  return zonaId;
}

export async function resolveZonaIdForNewEnvio(input: {
  logisticaId: string;
  direccion: string;
  lat?: number | null;
  lng?: number | null;
  zonaIdManual?: string | null;
}): Promise<{ zonaId: string | null; zonaManual: boolean }> {
  if (input.zonaIdManual) {
    const ok = await prisma.zona.findFirst({
      where: {
        id: input.zonaIdManual,
        logisticaId: input.logisticaId,
        activo: true,
      },
      select: { id: true },
    });
    if (ok) return { zonaId: ok.id, zonaManual: true };
  }

  const zonas = await loadZonasLogistica(input.logisticaId);
  const zonaId = await detectZonaId({
    direccion: input.direccion,
    lat: input.lat,
    lng: input.lng,
    zonas,
  });
  return { zonaId, zonaManual: false };
}
