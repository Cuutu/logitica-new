import { prisma } from "@/lib/prisma";
import { DEFAULT_MAP_CENTER } from "@/lib/constants";

export type DepositoLogistica = {
  lat: number;
  lng: number;
  direccion: string | null;
  /** Tiene depósito propio guardado (no el default CABA) */
  configured: boolean;
};

export type DepositoCoords = { lat: number; lng: number };

export async function getDepositoLogistica(
  logisticaId: string,
): Promise<DepositoLogistica> {
  const logistica = await prisma.logistica.findUnique({
    where: { id: logisticaId },
    select: {
      depositoDireccion: true,
      depositoLat: true,
      depositoLng: true,
    },
  });

  if (
    logistica?.depositoLat != null &&
    logistica.depositoLng != null &&
    Number.isFinite(logistica.depositoLat) &&
    Number.isFinite(logistica.depositoLng)
  ) {
    return {
      lat: logistica.depositoLat,
      lng: logistica.depositoLng,
      direccion: logistica.depositoDireccion,
      configured: true,
    };
  }

  return {
    lat: DEFAULT_MAP_CENTER.lat,
    lng: DEFAULT_MAP_CENTER.lng,
    direccion: null,
    configured: false,
  };
}

export function depositoStart(deposito: DepositoLogistica): DepositoCoords {
  return { lat: deposito.lat, lng: deposito.lng };
}
