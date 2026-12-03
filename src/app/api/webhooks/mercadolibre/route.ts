import { NextResponse } from "next/server";
import { after } from "next/server";
import {
  captureMercadolibreWebhookHeaders,
  enqueueMercadolibreWebhook,
  processMercadolibreWebhookInbox,
  scheduleMercadolibreWebhookProcessing,
} from "@/lib/mercadolibre/inbox";
import { isMercadolibreFlexEnabled } from "@/lib/mercadolibre/config";

export async function POST(request: Request) {
  if (!isMercadolibreFlexEnabled()) {
    return NextResponse.json(
      { ok: false, error: "ml_flex_disabled" },
      { status: 503 },
    );
  }

  // rawBody = texto HTTP crudo (req.text()) antes de cualquier parseo.
  const rawBody = await request.text();
  const headers = captureMercadolibreWebhookHeaders(request);

  const { eventId, duplicate, schedule, canonicalEventId } =
    await enqueueMercadolibreWebhook({
    rawBody,
    headers,
  });

  if (schedule) {
    scheduleMercadolibreWebhookProcessing(eventId);
  } else if (duplicate) {
    after(() => {
      void processMercadolibreWebhookInbox(canonicalEventId).catch((err) => {
        console.error("[ml-webhook-dedupe]", canonicalEventId, err);
      });
    });
  }

  return NextResponse.json({ ok: true, eventId, duplicate }, { status: 200 });
}

/** Health check */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "mercadolibre-webhook",
    enabled: isMercadolibreFlexEnabled(),
  });
}
