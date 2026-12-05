import type { EstadoEnvio } from "@/generated/prisma/client";
import type { SeguimientoMapa } from "@/lib/live-types";
import { sortParadasMerged } from "@/lib/rutas/chofer-dia";

const MAPA_ESTADOS: EstadoEnvio[] = ["ASIGNADO", "EN_CAMINO"];
const TERMINADO: EstadoEnvio[] = ["ENTREGADO", "FALLIDO", "REPROGRAMADO", "CANCELADO"];
const CHOFER_STALE_MS = 3 * 60 * 60 * 1000;

type EnvioMapaInput = {
  estado: EstadoEnvio;
  destinatario: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
  /** Solo la parada "Actual" (próxima a entregar) ve GPS del chofer. */
  esProximaParada: boolean;
  ruta: {
    estado: string;
    chofer: {
      user: { nombre: string };
      ubicacionHabilitada: boolean;
      ultimaLat: number | null;
      ultimaLng: number | null;
      ultimaUbicAt: Date | null;
    };
  } | null;
};

/**
 * Misma idea que paradaActiva en chofer: primera no terminada
 * según orden de ruta (EN_CAMINO → ASIGNADO → orden).
 */
export function esProximaParadaEnRuta(
  envioId: string,
  siblings: Array<{ id: string; estado: EstadoEnvio; orden: number | null }>,
): boolean {
  if (siblings.length === 0) return false;
  const ranked = sortParadasMerged(
    siblings.map((e) => ({
      ...e,
      rutaCreatedAt: 0,
      rutaIndex: 0,
    })),
  );
  const activa = ranked.find((e) => !TERMINADO.includes(e.estado));
  return activa?.id === envioId;
}

/**
 * Cuántas paradas pendientes quedan antes de este envío en la ruta.
 * `null` si el envío ya terminó o no está en la cola.
 */
export function enviosAntesEnRuta(
  envioId: string,
  siblings: Array<{ id: string; estado: EstadoEnvio; orden: number | null }>,
): { enviosAntes: number; totalPendientes: number } | null {
  if (siblings.length === 0) return null;
  const mine = siblings.find((e) => e.id === envioId);
  if (!mine || TERMINADO.includes(mine.estado)) return null;

  const ranked = sortParadasMerged(
    siblings.map((e) => ({
      ...e,
      rutaCreatedAt: 0,
      rutaIndex: 0,
    })),
  );
  const pendientes = ranked.filter((e) => !TERMINADO.includes(e.estado));
  const idx = pendientes.findIndex((e) => e.id === envioId);
  if (idx < 0) return null;

  return {
    enviosAntes: idx,
    totalPendientes: pendientes.length,
  };
}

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

  // GPS del chofer solo si este envío es el próximo a entregar
  if (envio.esProximaParada && envio.ruta?.estado === "EN_CURSO") {
    const { chofer } = envio.ruta;
    const fresh =
      chofer.ubicacionHabilitada &&
      chofer.ultimaUbicAt &&
      Date.now() - chofer.ultimaUbicAt.getTime() < CHOFER_STALE_MS;

    if (fresh && chofer.ultimaLat != null && chofer.ultimaLng != null) {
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
