import { NextResponse } from "next/server";
import { processMercadolibreWebhookQueue } from "@/lib/mercadolibre/inbox";
import {
  authorizeCronBearer,
  cronUnauthorizedResponse,
} from "@/lib/cron-auth";

/** Drena inbox webhooks ML + revalida filas pendientes de OAuth. */
export async function GET(request: Request) {
  const auth = authorizeCronBearer(request);
  if (!auth.ok) return cronUnauthorizedResponse(auth);

  try {
    const inbox = await processMercadolibreWebhookQueue(40);
    return NextResponse.json({ ok: true, inbox });
  } catch (err) {
    console.error("[cron/mercadolibre]", err);
    return NextResponse.json(
      { error: "Error procesando cola ML" },
      { status: 500 },
    );
  }
}
