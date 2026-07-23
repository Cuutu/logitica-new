import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/send";
import { LANDING } from "@/lib/landing";

export const runtime = "nodejs";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const nombre = clean(body.nombre, 120);
  const empresa = clean(body.empresa, 160);
  const email = clean(body.email, 200);
  const envios = clean(body.envios, 80);
  const mensaje = clean(body.mensaje, 2000);

  if (!nombre || !empresa || !email || !envios || !mensaje) {
    return NextResponse.json(
      { error: "Completá todos los campos." },
      { status: 400 },
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Email inválido." }, { status: 400 });
  }

  const to =
    process.env.LANDING_CONTACT_EMAIL?.trim() ||
    process.env.EMAIL_REPLY_TO?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    LANDING.email;

  const text = [
    `Nombre: ${nombre}`,
    `Empresa: ${empresa}`,
    `Email: ${email}`,
    `Envíos/mes: ${envios}`,
    "",
    mensaje,
  ].join("\n");

  const html = `
    <h2>Consulta landing tukit.app</h2>
    <p><strong>Nombre:</strong> ${escapeHtml(nombre)}</p>
    <p><strong>Empresa:</strong> ${escapeHtml(empresa)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p><strong>Envíos/mes:</strong> ${escapeHtml(envios)}</p>
    <p><strong>Mensaje:</strong></p>
    <p>${escapeHtml(mensaje).replace(/\n/g, "<br/>")}</p>
  `;

  const result = await sendEmail({
    to,
    subject: `[tukit] Contacto — ${empresa}`,
    text,
    html,
  });

  if (!result.sent) {
    return NextResponse.json(
      { error: "No se pudo enviar el mensaje. Probá por WhatsApp." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
