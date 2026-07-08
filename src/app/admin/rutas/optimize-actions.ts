"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { envioWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import {
  optimizeRouteOrderByRoad,
  type RoadOptimizeResult,
} from "@/lib/routing/route-road";

const LOCKED_ESTADOS = ["EN_CAMINO", "ENTREGADO", "FALLIDO"] as const;

async function buildOptimizePayload(
  envioIds: string[],
  lockedIds: string[],
  logisticaId: string,
) {
  const envios = await prisma.envio.findMany({
    where: { id: { in: envioIds }, ...envioWhereLogistica(logisticaId) },
    select: {
      id: true,
      direccion: true,
      lat: true,
      lng: true,
      estado: true,
      orden: true,
    },
  });

  const byId = new Map(envios.map((e) => [e.id, e]));
  const ordered = envioIds.filter((id) => byId.has(id));

  const withCoords = await ensureEnviosCoords(
    envios.map((e) => ({
      id: e.id,
      direccion: e.direccion,
      lat: e.lat,
      lng: e.lng,
    })),
  );

  const stops = withCoords
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({ id: e.id, lat: e.lat!, lng: e.lng! }));

  const autoLocked = envios
    .filter((e) =>
      LOCKED_ESTADOS.includes(e.estado as (typeof LOCKED_ESTADOS)[number]),
    )
    .map((e) => e.id);

  const lockedSet = new Set([...lockedIds, ...autoLocked]);
  const lockedPrefixIds = ordered.filter((id) => lockedSet.has(id));

  return optimizeRouteOrderByRoad({
    orderedIds: ordered,
    stops,
    lockedPrefixIds,
  });
}

export async function previewOptimizarEnvios(input: {
  envioIds: string[];
  lockedIds?: string[];
}): Promise<
  | { error: string }
  | (RoadOptimizeResult & { success: true })
> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.envioIds.length) {
    return { error: "Seleccioná al menos un envío" };
  }

  const result = await buildOptimizePayload(
    input.envioIds,
    input.lockedIds ?? [],
    logisticaId,
  );

  if (result.optimizedCount < 2) {
    return {
      error: "Se necesitan al menos 2 paradas con coordenadas para optimizar",
    };
  }

  return { success: true, ...result };
}

export async function optimizarRuta(rutaId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
    include: {
      envios: { orderBy: { orden: "asc" } },
    },
  });

  if (!ruta) return { error: "Ruta no encontrada" };
  if (ruta.estado !== "EN_CURSO") {
    return { error: "Solo rutas en curso se pueden optimizar" };
  }

  const envioIds = ruta.envios.map((e) => e.id);
  const result = await buildOptimizePayload(envioIds, [], logisticaId);

  if (result.optimizedCount < 2) {
    return {
      error: "Faltan coordenadas o hay menos de 2 paradas optimizables",
    };
  }

  const unchanged = result.orderedIds.every(
    (id, i) => id === envioIds[i],
  );

  await logAudit({
    userId: session.user.id,
    accion: "OPTIMIZAR_RUTA",
    entidad: "Ruta",
    entidadId: rutaId,
    detalle: formatAudit(result),
  });

  if (!unchanged) {
    await prisma.$transaction(
      result.orderedIds.map((envioId, index) =>
        prisma.envio.update({
          where: { id: envioId },
          data: { orden: index + 1 },
        }),
      ),
    );
  }

  revalidatePath(`/admin/rutas/${rutaId}`);
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/mapa");
  revalidatePath("/chofer");

  return {
    success: true,
    ...result,
    message: unchanged
      ? "La ruta ya está en orden óptimo"
      : result.routingMode === "road"
        ? `Ruta optimizada por calles · ahorro ${result.savedKm.toFixed(1)} km`
        : `Ruta optimizada (aprox.) · ahorro ${result.savedKm.toFixed(1)} km`,
  };
}

function formatAudit(r: RoadOptimizeResult) {
  const mode = r.routingMode === "road" ? "calles" : "aprox";
  return `${r.distanceKm.toFixed(1)} km ${mode} (−${r.savedKm.toFixed(1)} km)`;
}
