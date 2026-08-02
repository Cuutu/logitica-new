import { prisma } from "@/lib/prisma";
import {
  buildSeguimientoMapa,
  enviosAntesEnRuta,
  esProximaParadaEnRuta,
} from "@/lib/seguimiento-mapa";
import type { SeguimientoLiveData } from "@/lib/live-types";

type EnvioSeguimiento = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  estado: SeguimientoLiveData["estado"];
  lat: number | null;
  lng: number | null;
  rutaId: string | null;
  eventos: {
    id: string;
    estado: SeguimientoLiveData["estado"];
    nota: string | null;
    createdAt: Date;
  }[];
  ruta: {
    estado: string;
    chofer: {
      user: { nombre: string };
      ultimaLat: number | null;
      ultimaLng: number | null;
      ultimaUbicAt: Date | null;
      ubicacionHabilitada: boolean;
    };
  } | null;
};

export async function buildSeguimientoLiveData(
  envio: EnvioSeguimiento,
): Promise<SeguimientoLiveData> {
  let esProximaParada = false;
  let cola: SeguimientoLiveData["cola"] = null;

  if (envio.rutaId) {
    const siblings = await prisma.envio.findMany({
      where: { rutaId: envio.rutaId },
      select: { id: true, estado: true, orden: true },
    });
    esProximaParada = esProximaParadaEnRuta(envio.id, siblings);
    cola = enviosAntesEnRuta(envio.id, siblings);
  }

  return {
    updatedAt: new Date().toISOString(),
    codigo: envio.codigo,
    destinatario: envio.destinatario,
    direccion: envio.direccion,
    estado: envio.estado,
    eventos: envio.eventos.map((ev) => ({
      id: ev.id,
      estado: ev.estado,
      nota: ev.nota,
      createdAt: ev.createdAt.toISOString(),
    })),
    mapa: buildSeguimientoMapa({
      estado: envio.estado,
      destinatario: envio.destinatario,
      direccion: envio.direccion,
      lat: envio.lat,
      lng: envio.lng,
      esProximaParada,
      ruta: envio.ruta
        ? {
            estado: envio.ruta.estado,
            chofer: {
              user: envio.ruta.chofer.user,
              ubicacionHabilitada: envio.ruta.chofer.ubicacionHabilitada,
              ultimaLat: envio.ruta.chofer.ultimaLat,
              ultimaLng: envio.ruta.chofer.ultimaLng,
              ultimaUbicAt: envio.ruta.chofer.ultimaUbicAt,
            },
          }
        : null,
    }),
    cola,
  };
}
