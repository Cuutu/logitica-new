import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SeguimientoLive } from "@/components/seguimiento/seguimiento-live";
import { buildSeguimientoMapa } from "@/lib/seguimiento-mapa";
import type { SeguimientoLiveData } from "@/lib/live-types";

type PageProps = { params: Promise<{ codigo: string }> };

export default async function SeguimientoPage({ params }: PageProps) {
  const { codigo } = await params;

  const envio = await prisma.envio.findUnique({
    where: { codigo },
    include: {
      eventos: { orderBy: { createdAt: "desc" } },
      ruta: {
        include: {
          chofer: {
            include: { user: { select: { nombre: true } } },
          },
        },
      },
    },
  });

  if (!envio) notFound();

  const initial: SeguimientoLiveData = {
    updatedAt: new Date().toISOString(),
    codigo: envio.codigo,
    destinatario: envio.destinatario,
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
      ruta: envio.ruta
        ? {
            estado: envio.ruta.estado,
            chofer: {
              user: envio.ruta.chofer.user,
              ultimaLat: envio.ruta.chofer.ultimaLat,
              ultimaLng: envio.ruta.chofer.ultimaLng,
              ultimaUbicAt: envio.ruta.chofer.ultimaUbicAt,
            },
          }
        : null,
    }),
  };

  return <SeguimientoLive codigo={codigo} initial={initial} />;
}
