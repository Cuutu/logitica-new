import { NextResponse } from "next/server";
import { processVentanaAlerts } from "@/lib/push/ventana-alerts";

function authorize(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // Dev local sin secret: permitir solo en development
    return process.env.NODE_ENV === "development";
  }
  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

export async function GET(request: Request) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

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
