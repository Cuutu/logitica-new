import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildSeguimientoMapa } from "@/lib/seguimiento-mapa";
import type { SeguimientoLiveData } from "@/lib/live-types";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ codigo: string }> };

export async function GET(_req: Request, { params }: RouteParams) {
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

  if (!envio) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const data: SeguimientoLiveData = {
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

  return NextResponse.json(data);
}
