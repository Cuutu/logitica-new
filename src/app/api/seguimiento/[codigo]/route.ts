import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildSeguimientoLiveData } from "@/lib/seguimiento-live-data";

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

  const data = await buildSeguimientoLiveData(envio);
  return NextResponse.json(data);
}
