import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logIntegracion } from "@/lib/integraciones/log";
import { deactivateTiendanubeIntegracion } from "@/lib/tiendanube/lifecycle";
import { verifyTiendanubeWebhookHmac } from "@/lib/tiendanube/hmac";

/**
 * Tiendanube LGPD — desinstalación / redact store.
 * No borra envíos operativos (política: conservar datos fiscales/ops).
 * Solo desactiva integración y revoca credenciales.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-linkedstore-hmac-sha256");
  // Si hay secret configurado, exigir firma; si no, aceptar (partners setup)
  const { isTiendanubeConfigured } = await import("@/lib/tiendanube/config");
  if (isTiendanubeConfigured()) {
    if (!verifyTiendanubeWebhookHmac(rawBody, signature)) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    }
  }

  let body: { store_id?: number | string };
  try {
    body = JSON.parse(rawBody) as { store_id?: number | string };
  } catch {
    return NextResponse.json({ ok: true });
  }

  const storeId = body.store_id != null ? String(body.store_id) : null;
  if (storeId) {
    const integracion = await prisma.integracion.findUnique({
      where: {
        plataforma_storeId: { plataforma: "TIENDANUBE", storeId },
      },
    });
    if (integracion) {
      await deactivateTiendanubeIntegracion(integracion.id, "lgpd");
      await logIntegracion({
        integracionId: integracion.id,
        mensaje: "LGPD store/redact — integración pausada (envíos conservados)",
        detalle: storeId,
      });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
