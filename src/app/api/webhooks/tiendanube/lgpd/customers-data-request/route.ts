import { NextResponse } from "next/server";
import { verifyTiendanubeWebhookHmac } from "@/lib/tiendanube/hmac";
import { isTiendanubeConfigured } from "@/lib/tiendanube/config";

/**
 * Tiendanube LGPD — customers/data_request.
 * Stub: ack. Sin export de PII aún.
 * Bloqueante para producción abierta.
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

  console.info("[tn-lgpd] customers-data-request ack", {
    storeId,
    stub: true,
  });

  return NextResponse.json({ ok: true, stub: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, stub: true });
}
