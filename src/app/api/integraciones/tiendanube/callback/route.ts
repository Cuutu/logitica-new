import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { verifySignedPayload } from "@/lib/integraciones/crypto";
import { exchangeTiendanubeCode } from "@/lib/tiendanube/client";
import { finishTiendanubeConnection } from "@/lib/tiendanube/connect";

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
      `/admin/integraciones?error=${encodeURIComponent("oauth_incompleto: Tiendanube no devolvió code. Usá el botón Conectar en Reparto.")}`,
    );
  }

  if (!state) {
    redirect(
      `/admin/integraciones?oauth_code=${encodeURIComponent(code)}&hint=${encodeURIComponent("Autorizaste sin pasar por Reparto — elegí cliente y Conectar con code")}`,
    );
  }

  const payload = verifySignedPayload<{
    clienteId: string;
    nonce: string;
    returnTo?: string;
  }>(state);
  if (!payload?.clienteId) {
    redirect(
      `/admin/integraciones?oauth_code=${encodeURIComponent(code)}&error=${encodeURIComponent("state_invalido")}`,
    );
  }

  const returnPath = payload.returnTo?.startsWith("/")
    ? payload.returnTo
    : "/admin/integraciones";

  let storeName: string;
  try {
    const token = await exchangeTiendanubeCode(code);
    const result = await finishTiendanubeConnection({
      clienteId: payload.clienteId,
      storeId: String(token.user_id),
      accessToken: token.access_token,
      source: "oauth",
    });
    storeName = result.storeName;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error OAuth";
    redirect(
      `/admin/integraciones?oauth_code=${encodeURIComponent(code)}&error=${encodeURIComponent(msg)}`,
    );
  }

  redirect(
    `${returnPath}?connected=${encodeURIComponent(storeName)}`,
  );
}

/** Health check — Tiendanube valida redirect URL */
export async function POST() {
  return NextResponse.json({ ok: true });
}
