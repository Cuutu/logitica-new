import { NextResponse } from "next/server";
import { reenviarSeguimientoLinks } from "@/lib/seguimiento-reenviar";
import { clientIp, consumeRateLimit } from "@/lib/simple-rate-limit";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";

export const runtime = "nodejs";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

const GENERIC_OK =
  "Si hay un envío activo con esos datos, te mandamos el link en unos segundos.";

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!consumeRateLimit(`reenviar:${ip}`, { limit: 5, windowMs: 15 * 60_000 })) {
    return NextResponse.json(
      { error: "Demasiados pedidos. Probá más tarde." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const telefono =
    typeof body.telefono === "string" ? body.telefono.trim() : "";

  if (!email && !telefono) {
    return NextResponse.json(
      { error: "Ingresá un email o un WhatsApp." },
      { status: 400 },
    );
  }

  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: "Email inválido." }, { status: 400 });
  }

  if (telefono && !normalizeWhatsAppPhone(telefono) && telefono.replace(/\D/g, "").length < 8) {
    return NextResponse.json(
      { error: "WhatsApp inválido. Usá código de área + número." },
      { status: 400 },
    );
  }

  // Siempre respuesta genérica (anti-enumeración)
  try {
    await reenviarSeguimientoLinks({
      email: email || undefined,
      telefono: telefono || undefined,
    });
  } catch (err) {
    console.error("[api:seguimiento/reenviar]", err);
  }

  return NextResponse.json({ ok: true, message: GENERIC_OK });
}
