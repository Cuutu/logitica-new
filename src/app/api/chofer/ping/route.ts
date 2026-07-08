import { NextResponse } from "next/server";

/** Health check liviano para detectar conectividad real del chofer */
export async function GET() {
  return NextResponse.json({ ok: true, t: Date.now() });
}
