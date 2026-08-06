import { NextResponse } from "next/server";
import type { MercadolibreNotification } from "@/lib/mercadolibre/client";
import { handleMercadolibreWebhook } from "@/lib/mercadolibre/ingest";
import { isMercadolibreFlexEnabled } from "@/lib/mercadolibre/config";

export async function POST(request: Request) {
  if (!isMercadolibreFlexEnabled()) {
    return NextResponse.json(
      { ok: false, error: "ml_flex_disabled" },
      { status: 503 },
    );
  }

  let notification: MercadolibreNotification;
  try {
    notification = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (!notification.user_id || !notification.resource) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const result = await handleMercadolibreWebhook(notification);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}

/** Health check */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "mercadolibre-webhook",
    enabled: isMercadolibreFlexEnabled(),
  });
}
