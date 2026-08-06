import { NextResponse } from "next/server";
import { processTiendanubeWebhookQueue } from "@/lib/tiendanube/inbox";
import { processTiendanubeOutboundRetries } from "@/lib/tiendanube/sync-outbound";
import {
  authorizeCronBearer,
  cronUnauthorizedResponse,
} from "@/lib/cron-auth";

/** Drena inbox webhooks TN + reintentos outbound. */
export async function GET(request: Request) {
  const auth = authorizeCronBearer(request);
  if (!auth.ok) return cronUnauthorizedResponse(auth);

  try {
    const [inbox, outbound] = await Promise.all([
      processTiendanubeWebhookQueue(30),
      processTiendanubeOutboundRetries(20),
    ]);
    return NextResponse.json({ ok: true, inbox, outbound });
  } catch (err) {
    console.error("[cron/tiendanube]", err);
    return NextResponse.json(
      { error: "Error procesando cola TN" },
      { status: 500 },
    );
  }
}
