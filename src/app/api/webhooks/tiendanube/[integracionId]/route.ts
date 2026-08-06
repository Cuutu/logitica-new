import { NextResponse } from "next/server";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTiendanubeWebhookHmac } from "@/lib/tiendanube/hmac";
import {
  enqueueTiendanubeWebhook,
  processTiendanubeWebhookEvent,
  scheduleTiendanubeWebhookProcessing,
  type TnWebhookPayload,
} from "@/lib/tiendanube/inbox";

type RouteContext = { params: Promise<{ integracionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { integracionId } = await context.params;

  const rawBody = await request.text();
  const signature = request.headers.get("x-linkedstore-hmac-sha256");

  if (!verifyTiendanubeWebhookHmac(rawBody, signature)) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  let payload: TnWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as TnWebhookPayload;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (
    payload.store_id == null ||
    !payload.event ||
    (payload.event.startsWith("order/") && payload.id == null)
  ) {
    return NextResponse.json(
      { error: "payload_incompleto" },
      { status: 400 },
    );
  }

  const integracion = await prisma.integracion.findUnique({
    where: { id: integracionId },
    select: {
      id: true,
      activa: true,
      storeId: true,
      plataforma: true,
      uninstalledAt: true,
      cliente: { select: { logisticaId: true } },
    },
  });

  if (
    !integracion ||
    integracion.plataforma !== "TIENDANUBE" ||
    (!integracion.activa &&
      payload.event !== "app/uninstalled" &&
      payload.event !== "app/resumed" &&
      payload.event !== "app/suspended")
  ) {
    return NextResponse.json({ error: "Integración inactiva" }, { status: 404 });
  }

  if (String(payload.store_id) !== integracion.storeId) {
    return NextResponse.json({ error: "store_id no coincide" }, { status: 403 });
  }

  // Resolver solo por integracionId de la URL (tenant vía cliente.logisticaId)
  const { eventId, duplicate } = await enqueueTiendanubeWebhook({
    integracionId: integracion.id,
    logisticaId: integracion.cliente.logisticaId,
    storeId: integracion.storeId,
    payload,
  });

  if (!duplicate) {
    scheduleTiendanubeWebhookProcessing(eventId);
  } else {
    // Dedupe: igual re-encolar process por si el anterior falló
    after(() => {
      void processTiendanubeWebhookEvent(eventId);
    });
  }

  return NextResponse.json({ ok: true, eventId, duplicate }, { status: 200 });
}
