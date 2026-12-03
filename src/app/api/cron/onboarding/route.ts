import { NextResponse } from "next/server";
import {
  authorizeCronBearer,
  cronUnauthorizedResponse,
} from "@/lib/cron-auth";
import { reconcileAllOnboardings } from "@/lib/onboarding/reconcile";

/**
 * Reconcilia onboarding de todas las logísticas + propone acciones.
 * Auth: Authorization: Bearer ${CRON_SECRET}
 */
export async function GET(request: Request) {
  const auth = authorizeCronBearer(request);
  if (!auth.ok) return cronUnauthorizedResponse(auth);

  try {
    const result = await reconcileAllOnboardings();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron/onboarding]", err);
    return NextResponse.json(
      { error: "Error reconciliando onboarding" },
      { status: 500 },
    );
  }
}
