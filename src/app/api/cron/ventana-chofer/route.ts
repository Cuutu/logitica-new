import { NextResponse } from "next/server";
import { processVentanaAlerts } from "@/lib/push/ventana-alerts";
import {
  authorizeCronBearer,
  cronUnauthorizedResponse,
} from "@/lib/cron-auth";

export async function GET(request: Request) {
  const auth = authorizeCronBearer(request);
  if (!auth.ok) return cronUnauthorizedResponse(auth);

  try {
    const result = await processVentanaAlerts();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron/ventana-chofer]", err);
    return NextResponse.json(
      { error: "Error procesando alertas" },
      { status: 500 },
    );
  }
}
