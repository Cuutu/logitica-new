import { NextResponse } from "next/server";

/** Tiendanube LGPD — reporte datos consumidor (MVP: ack) */
export async function POST() {
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
