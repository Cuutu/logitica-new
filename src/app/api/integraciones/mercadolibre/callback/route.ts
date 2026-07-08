import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { verifySignedPayload } from "@/lib/integraciones/crypto";
import { exchangeMercadolibreCode } from "@/lib/mercadolibre/client";
import { finishMercadolibreConnection } from "@/lib/mercadolibre/connect";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    redirect(`/admin/integraciones?error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    redirect(
      `/admin/integraciones?error=${encodeURIComponent("oauth_incompleto: Mercado Libre no devolvió code. Usá Conectar en Reparto.")}`,
    );
  }

  if (!state) {
    redirect(
      `/admin/integraciones?oauth_code=${encodeURIComponent(code)}&hint=${encodeURIComponent("Autorizaste sin pasar por Reparto — volvé a intentar desde el botón Conectar")}`,
    );
  }

  const payload = verifySignedPayload<{
    clienteId: string;
    nonce: string;
    returnTo?: string;
  }>(state);
  if (!payload?.clienteId) {
    redirect(
      `/admin/integraciones?error=${encodeURIComponent("state_invalido")}`,
    );
  }

  const returnPath = payload.returnTo?.startsWith("/")
    ? payload.returnTo
    : "/admin/integraciones";

  let storeName: string;
  try {
    const token = await exchangeMercadolibreCode(code);
    const result = await finishMercadolibreConnection({
      clienteId: payload.clienteId,
      userId: String(token.user_id),
      token,
      source: "oauth",
    });
    storeName = result.storeName;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error OAuth";
    redirect(`/admin/integraciones?error=${encodeURIComponent(msg)}`);
  }

  redirect(`${returnPath}?connected=${encodeURIComponent(storeName)}`);
}

export async function POST() {
  return NextResponse.json({ ok: true });
}
