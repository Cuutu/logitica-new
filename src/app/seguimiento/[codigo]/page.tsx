import { notFound, redirect } from "next/navigation";
import { SeguimientoLive } from "@/components/seguimiento/seguimiento-live";
import {
  buildSeguimientoLiveData,
  loadEnvioSeguimiento,
} from "@/lib/seguimiento-live-data";
import { resolveEnvioCodigo } from "@/lib/seguimiento-resolve";

type PageProps = { params: Promise<{ codigo: string }> };

export default async function SeguimientoPage({ params }: PageProps) {
  const { codigo: raw } = await params;
  const codigo = await resolveEnvioCodigo(raw);

  if (!codigo) notFound();

  if (codigo !== raw) {
    redirect(`/seguimiento/${codigo}`);
  }

  const envio = await loadEnvioSeguimiento(codigo);
  if (!envio) notFound();

  const initial = await buildSeguimientoLiveData(envio);

  return <SeguimientoLive codigo={codigo} initial={initial} />;
}
