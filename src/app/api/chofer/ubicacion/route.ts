import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

import { getChoferRutaIdsHoy } from "@/lib/rutas/chofer-dia";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { resolveAuthorizedChofer } = await import("@/lib/chofer-profile");
  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: 401 });
  }

  let body: { lat?: number; lng?: number; accuracy?: number; rutaId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const { lat, lng, accuracy, rutaId } = body;
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return NextResponse.json({ error: "lat/lng requeridos" }, { status: 400 });
  }

  const choferId = resolved.choferId;

  const chofer = await prisma.chofer.findUnique({
    where: { id: choferId },
    select: { ubicacionHabilitada: true },
  });
  if (!chofer?.ubicacionHabilitada) {
    return NextResponse.json(
      { error: "Seguimiento GPS deshabilitado", code: "GPS_DISABLED" },
      { status: 403 },
    );
  }

  if (rutaId) {
    const activas = await getChoferRutaIdsHoy(choferId);
    if (!activas.includes(rutaId)) {
      return NextResponse.json({ error: "Ruta no activa" }, { status: 403 });
    }
  }

  const now = new Date();

  await prisma.$transaction([
    prisma.chofer.update({
      where: { id: choferId },
      data: {
        ultimaLat: lat,
        ultimaLng: lng,
        ultimaUbicAt: now,
      },
    }),
    prisma.ubicacionChofer.create({
      data: {
        choferId,
        rutaId: rutaId ?? null,
        lat,
        lng,
        accuracy:
          typeof accuracy === "number" && Number.isFinite(accuracy)
            ? accuracy
            : null,
      },
    }),
  ]);

  return NextResponse.json({ ok: true, at: now.toISOString() });
}
