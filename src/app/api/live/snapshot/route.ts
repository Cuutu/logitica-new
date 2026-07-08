import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminPanelRole } from "@/lib/admin-access";
import { buildLiveSnapshot } from "@/lib/live-snapshot";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user || !isAdminPanelRole(session.user.rol) || !session.user.logisticaId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const snapshot = await buildLiveSnapshot(session.user.logisticaId);
  return NextResponse.json(snapshot);
}
