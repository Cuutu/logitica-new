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
import {
  paradasSinUbicacion,
  type ParadaSinUbicacion,
} from "@/lib/route-optimize";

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
      destinatario: true,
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

  const result = await optimizeRouteOrderByRoad({
    orderedIds: ordered,
    stops,
    lockedPrefixIds,
    start: deposito,
  });
  return {
    ...result,
    /** Paradas sin coordenadas: quedan al final, en su orden actual. */
    sinUbicacion: paradasSinUbicacion(result.skippedIds, envios),
  };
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
  choferId?: string;
  sinUbicacion?: ParadaSinUbicacion[];
} & Partial<RoadOptimizeResult>;

/** Rutas que todavía se pueden reordenar (no finalizadas). */
const ESTADOS_OPTIMIZABLES = new Set(["EN_CURSO", "PLANIFICADA"]);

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
  if (!ESTADOS_OPTIMIZABLES.has(ruta.estado) || ruta.finishedAt) {
    if (strict) return { error: "Una ruta finalizada no se puede optimizar" };
    return { success: true as const, skipped: true };
  }

  const envioIds = ruta.envios.map((e) => e.id);
  if (envioIds.length === 0) {
    return { success: true as const, skipped: true };
  }

  const result = await buildOptimizePayload(envioIds, [], logisticaId);

  if (result.optimizedCount < 2) {
    if (strict) {
      const sin = result.sinUbicacion.length;
      return {
        error:
          sin > 0
            ? `Hacen falta al menos 2 paradas con ubicación para optimizar: ${sin} ${sin === 1 ? "parada no tiene" : "paradas no tienen"} ubicación en el mapa. Corregí la dirección o marcá el punto desde el detalle del envío.`
            : "Hacen falta al menos 2 paradas pendientes para optimizar",
      };
    }
    revalidateRutaPaths(rutaId);
    return {
      success: true as const,
      skipped: true,
      choferId: ruta.choferId,
      ...result,
    };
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
    choferId: ruta.choferId,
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
  | (RoadOptimizeResult & {
      success: true;
      sinUbicacion: ParadaSinUbicacion[];
    })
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
    const sin = result.sinUbicacion.length;
    return {
      error:
        sin > 0
          ? `Se necesitan al menos 2 paradas con ubicación para optimizar (${sin} sin ubicación en el mapa)`
          : "Se necesitan al menos 2 paradas con coordenadas para optimizar",
    };
  }

  return { success: true, ...result };
}

export async function optimizarRuta(rutaId: string): Promise<ReoptimizarResult> {
  return reoptimizarRuta(rutaId, { strict: true, audit: true });
}
