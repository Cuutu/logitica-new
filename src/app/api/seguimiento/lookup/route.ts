import { NextResponse } from "next/server";
import { resolveEnvioCodigo } from "@/lib/seguimiento-resolve";
import { clientIp, consumeRateLimit } from "@/lib/simple-rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!consumeRateLimit(`lookup:${ip}`, { limit: 30, windowMs: 60_000 })) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá en un momento." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const raw = typeof body.codigo === "string" ? body.codigo : "";
  const codigo = await resolveEnvioCodigo(raw);

  if (!codigo) {
    return NextResponse.json(
      { error: "No encontramos ese código. Revisá el mensaje o pedí el link abajo." },
      { status: 404 },
    );
  }

  return NextResponse.json({ codigo, url: `/seguimiento/${codigo}` });
}
