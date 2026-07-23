import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SeguimientoLive } from "@/components/seguimiento/seguimiento-live";
import { buildSeguimientoLiveData } from "@/lib/seguimiento-live-data";
import { resolveEnvioCodigo } from "@/lib/seguimiento-resolve";

type PageProps = { params: Promise<{ codigo: string }> };

export default async function SeguimientoPage({ params }: PageProps) {
  const { codigo: raw } = await params;
  const codigo = await resolveEnvioCodigo(raw);

  if (!codigo) notFound();

  if (codigo !== raw) {
    redirect(`/seguimiento/${codigo}`);
  }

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

  const initial = await buildSeguimientoLiveData(envio);

  return <SeguimientoLive codigo={codigo} initial={initial} />;
}
