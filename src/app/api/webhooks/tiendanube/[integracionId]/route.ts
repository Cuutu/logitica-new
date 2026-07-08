import { NextResponse } from "next/server";
import { handleTiendanubeWebhook } from "@/lib/tiendanube/ingest";
import { logIntegracion } from "@/lib/integraciones/log";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ integracionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { integracionId } = await context.params;

  const integracion = await prisma.integracion.findUnique({
    where: { id: integracionId },
    select: { id: true, activa: true, storeId: true },
  });

  if (!integracion?.activa) {
    return NextResponse.json({ error: "Integración inactiva" }, { status: 404 });
  }

  let payload: { store_id?: number | string; event?: string; id?: number | string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (
    payload.store_id != null &&
    String(payload.store_id) !== integracion.storeId
  ) {
    return NextResponse.json({ error: "store_id no coincide" }, { status: 403 });
  }

  try {
    const result = await handleTiendanubeWebhook(integracionId, payload);
    return NextResponse.json(result);
  } catch (err) {
    await logIntegracion({
      integracionId,
      nivel: "ERROR",
      mensaje: "Webhook falló",
      detalle: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
