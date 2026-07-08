import type { EstadoEnvio } from "@/generated/prisma/client";
import type { SeguimientoMapa } from "@/lib/live-types";

const MAPA_ESTADOS: EstadoEnvio[] = ["ASIGNADO", "EN_CAMINO"];
const CHOFER_STALE_MS = 3 * 60 * 60 * 1000;

type EnvioMapaInput = {
  estado: EstadoEnvio;
  destinatario: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
  ruta: {
    estado: string;
    chofer: {
      user: { nombre: string };
      ultimaLat: number | null;
      ultimaLng: number | null;
      ultimaUbicAt: Date | null;
    };
  } | null;
};

export function buildSeguimientoMapa(envio: EnvioMapaInput): SeguimientoMapa | null {
  if (!MAPA_ESTADOS.includes(envio.estado)) return null;
  if (envio.lat == null || envio.lng == null) return null;

  const mapa: SeguimientoMapa = {
    destino: {
      lat: envio.lat,
      lng: envio.lng,
      label: envio.destinatario,
      sublabel: envio.direccion,
    },
  };

  if (envio.ruta?.estado === "EN_CURSO") {
    const { chofer } = envio.ruta;
    const fresh =
      chofer.ultimaUbicAt &&
      Date.now() - chofer.ultimaUbicAt.getTime() < CHOFER_STALE_MS;

    if (
      fresh &&
      chofer.ultimaLat != null &&
      chofer.ultimaLng != null
    ) {
      mapa.chofer = {
        lat: chofer.ultimaLat,
        lng: chofer.ultimaLng,
        label: chofer.user.nombre,
        updatedAt: chofer.ultimaUbicAt!.toISOString(),
      };
    }
  }

  return mapa;
}
