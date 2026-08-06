import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

/**
 * Auth Vercel Cron / manual cron callers.
 * Solo `Authorization: Bearer ${CRON_SECRET}`.
 * No query string.
 */
export function authorizeCronBearer(request: Request):
  | { ok: true }
  | { ok: false; status: 401 | 500; body: { error: string } } {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return {
      ok: false,
      status: 500,
      body: { error: "cron_misconfigured" },
    };
  }

  const auth = request.headers.get("authorization");
  if (!auth) {
    return { ok: false, status: 401, body: { error: "No autorizado" } };
  }

  const [scheme, token] = auth.split(/\s+/, 2);
  if (!scheme || !token || scheme.toLowerCase() !== "bearer") {
    return { ok: false, status: 401, body: { error: "No autorizado" } };
  }

  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, body: { error: "No autorizado" } };
  }

  return { ok: true };
}

export function cronUnauthorizedResponse(
  result: Extract<ReturnType<typeof authorizeCronBearer>, { ok: false }>,
) {
  return NextResponse.json(result.body, { status: result.status });
}
