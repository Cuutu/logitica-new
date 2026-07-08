import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logIntegracion } from "@/lib/integraciones/log";

/** Tiendanube LGPD — desinstalación tienda */
export async function POST(request: Request) {
  let body: { store_id?: number | string };
  try {
    body = await request.json();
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
      await prisma.integracion.update({
        where: { id: integracion.id },
        data: { activa: false },
      });
      await logIntegracion({
        integracionId: integracion.id,
        mensaje: "LGPD store/redact — integración pausada",
        detalle: storeId,
      });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
