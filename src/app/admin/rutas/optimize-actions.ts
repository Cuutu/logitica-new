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
import { depositoStart, getDepositoLogistica } from "@/lib/logistica-deposito";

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

  const deposito = depositoStart(await getDepositoLogistica(logisticaId));

  return optimizeRouteOrderByRoad({
    orderedIds: ordered,
    stops,
    lockedPrefixIds,
    start: deposito,
  });
}

function formatAudit(r: RoadOptimizeResult) {
  const mode = r.routingMode === "road" ? "calles" : "aprox";
  return `${r.distanceKm.toFixed(1)} km ${mode} (−${r.savedKm.toFixed(1)} km)`;
}

function revalidateRutaPaths(rutaId: string) {
  revalidatePath(`/admin/rutas/${rutaId}`);
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/mapa");
  revalidatePath("/admin/envios");
  revalidatePath("/chofer");
}

type ReoptimizarOpts = {
  logisticaId: string;
  userId?: string;
  /** Si true, devuelve error cuando no hay 2+ paradas optimizables */
  strict?: boolean;
  /** Registrar en audit log (default true si hay userId) */
  audit?: boolean;
};

type ReoptimizarSuccess = {
  success: true;
  skipped: boolean;
  unchanged?: boolean;
  message?: string;
} & Partial<RoadOptimizeResult>;

type ReoptimizarResult = { error: string } | ReoptimizarSuccess;

export async function reoptimizarRuta(
  rutaId: string,
  opts?: Partial<ReoptimizarOpts>,
): Promise<ReoptimizarResult> {
  let logisticaId = opts?.logisticaId;
  let userId = opts?.userId;
  const strict = opts?.strict ?? false;

  if (!logisticaId) {
    const session = await requireAdminWriteAction();
    logisticaId = session.user.logisticaId!;
    userId ??= session.user.id;
  }

  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
    include: {
      envios: { orderBy: { orden: "asc" } },
    },
  });

  if (!ruta) return { error: "Ruta no encontrada" };
  if (ruta.estado !== "EN_CURSO") {
    if (strict) return { error: "Solo rutas en curso se pueden optimizar" };
    return { success: true as const, skipped: true };
  }

  const envioIds = ruta.envios.map((e) => e.id);
  if (envioIds.length === 0) {
    return { success: true as const, skipped: true };
  }

  const result = await buildOptimizePayload(envioIds, [], logisticaId);

  if (result.optimizedCount < 2) {
    if (strict) {
      return {
        error: "Faltan coordenadas o hay menos de 2 paradas optimizables",
      };
    }
    revalidateRutaPaths(rutaId);
    return { success: true as const, skipped: true, ...result };
  }

  const unchanged = result.orderedIds.every(
    (id, i) => id === envioIds[i],
  );

  const shouldAudit = opts?.audit ?? Boolean(userId);
  if (shouldAudit && userId && !unchanged) {
    await logAudit({
      userId,
      accion: "OPTIMIZAR_RUTA",
      entidad: "Ruta",
      entidadId: rutaId,
      detalle: formatAudit(result),
    });
  }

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

  revalidateRutaPaths(rutaId);

  return {
    success: true as const,
    unchanged,
    skipped: false,
    ...result,
    message: unchanged
      ? "La ruta ya está en orden óptimo"
      : result.routingMode === "road"
        ? `Ruta optimizada por calles · ahorro ${result.savedKm.toFixed(1)} km`
        : `Ruta optimizada (aprox.) · ahorro ${result.savedKm.toFixed(1)} km`,
  };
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

export async function optimizarRuta(rutaId: string): Promise<ReoptimizarResult> {
  return reoptimizarRuta(rutaId, { strict: true, audit: true });
}
