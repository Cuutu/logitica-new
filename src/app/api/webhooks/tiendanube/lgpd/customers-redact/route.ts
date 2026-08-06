import { NextResponse } from "next/server";
import { verifyTiendanubeWebhookHmac } from "@/lib/tiendanube/hmac";
import { isTiendanubeConfigured } from "@/lib/tiendanube/config";

/**
 * Tiendanube LGPD — customers/redact.
 * Stub: ack seguro. NO borra PII operativa/fiscal.
 * Bloqueante para producción abierta / review pública de la app.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-linkedstore-hmac-sha256");

  if (isTiendanubeConfigured()) {
    if (!verifyTiendanubeWebhookHmac(rawBody, signature)) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    }
  }

  let storeId: string | null = null;
  try {
    const body = JSON.parse(rawBody) as { store_id?: number | string };
    storeId = body.store_id != null ? String(body.store_id) : null;
  } catch {
    return NextResponse.json({ ok: true });
  }

  // Observabilidad sin PII: solo store_id + evento
  console.info("[tn-lgpd] customers-redact ack", {
    storeId,
    stub: true,
  });

  return NextResponse.json({ ok: true, stub: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, stub: true });
}
