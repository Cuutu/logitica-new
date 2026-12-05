import { NextResponse } from "next/server";
import {
  buildSeguimientoLiveData,
  loadEnvioSeguimiento,
} from "@/lib/seguimiento-live-data";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ codigo: string }> };

/** Público: solo devuelve lo que arma buildSeguimientoLiveData (sin notas internas). */
export async function GET(_req: Request, { params }: RouteParams) {
  const { codigo } = await params;

  const envio = await loadEnvioSeguimiento(codigo);
  if (!envio) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const data = await buildSeguimientoLiveData(envio);
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
