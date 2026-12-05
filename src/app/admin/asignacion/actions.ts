"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminWriteAction } from "@/lib/admin-access";
import {
  choferWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import { dayRangeAr } from "@/lib/timezone-ar";
import {
  diaPlanFrase,
  fechaKeyDePlan,
  isDiaPlan,
  type DiaPlan,
} from "@/lib/asignacion/dia-plan";
import { buildPreviewAsignacion } from "@/lib/asignacion/reglas";
import {
  parsePolygonJson,
  type LatLng,
} from "@/lib/asignacion/polygon";
import { asignarEnviosAChofer } from "@/app/admin/envios/actions";
import { logAudit } from "@/lib/audit";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { MAP_ROUTE_COLORS } from "@/lib/map-utils";

function validatePolygon(ring: LatLng[] | null | undefined) {
  if (!ring || ring.length < 3) {
    return { error: "El territorio necesita al menos 3 puntos en el mapa" };
  }
  for (const [lat, lng] of ring) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { error: "Polígono inválido" };
    }
  }
  return { ok: true as const };
}

function uniqueIds(ids: string[]) {
  return [...new Set(ids.filter(Boolean))];
}

export async function upsertAsignacionRegla(input: {
  id?: string;
  /** 1..N choferes. Primero = principal. */
  choferIds: string[];
  nombre?: string;
  polygon: LatLng[];
  color?: string | null;
  activo?: boolean;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const choferIds = uniqueIds(input.choferIds);
  if (choferIds.length === 0) {
    return { error: "Elegí al menos un chofer" };
  }

  const polyCheck = validatePolygon(input.polygon);
  if ("error" in polyCheck) return polyCheck;

  const choferes = await prisma.chofer.findMany({
    where: {
      id: { in: choferIds },
      ...choferWhereLogistica(logisticaId),
      activo: true,
    },
    select: { id: true, user: { select: { nombre: true } } },
  });
  if (choferes.length !== choferIds.length) {
    return { error: "Uno o más choferes no son válidos" };
  }

  const primaryId = choferIds[0]!;
  const primary = choferes.find((c) => c.id === primaryId)!;
  const nombres = choferIds
    .map((id) => choferes.find((c) => c.id === id)?.user.nombre)
    .filter(Boolean);

  const activo = input.activo ?? true;
  const nombre =
    input.nombre?.trim() ||
    `Territorio · ${nombres.join(", ")}`;
  const color =
    input.color?.trim() ||
    MAP_ROUTE_COLORS[
      Math.abs(
        [...primaryId].reduce((a, c) => a + c.charCodeAt(0), 0),
      ) % MAP_ROUTE_COLORS.length
    ]!;

  const polygonJson = input.polygon as unknown as Prisma.InputJsonValue;

  try {
    if (input.id) {
      const existing = await prisma.asignacionRegla.findFirst({
        where: { id: input.id, logisticaId },
      });
      if (!existing) return { error: "Territorio no encontrado" };

      await prisma.$transaction(async (tx) => {
        await tx.asignacionRegla.update({
          where: { id: input.id },
          data: {
            choferId: primaryId,
            nombre,
            polygon: polygonJson,
            color,
            activo,
          },
        });
        await tx.asignacionReglaChofer.deleteMany({
          where: { reglaId: input.id },
        });
        await tx.asignacionReglaChofer.createMany({
          data: choferIds.map((choferId) => ({
            reglaId: input.id!,
            choferId,
          })),
        });
      });
    } else {
      await prisma.$transaction(async (tx) => {
        const created = await tx.asignacionRegla.create({
          data: {
            logisticaId,
            choferId: primaryId,
            nombre,
            polygon: polygonJson,
            color,
            activo,
          },
        });
        await tx.asignacionReglaChofer.createMany({
          data: choferIds.map((choferId) => ({
            reglaId: created.id,
            choferId,
          })),
        });
      });
    }
  } catch {
    return { error: "No se pudo guardar el territorio" };
  }

  await logAudit({
    userId: session.user.id,
    accion: input.id ? "EDITAR" : "CREAR",
    entidad: "AsignacionRegla",
    entidadId: input.id ?? primaryId,
    detalle: `${nombre} · ${input.polygon.length} vértices → ${nombres.join(", ")}`,
  });

  revalidatePath("/admin/asignacion");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/rutas");
  return { success: true };
}

export async function deleteAsignacionRegla(id: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const existing = await prisma.asignacionRegla.findFirst({
    where: { id, logisticaId },
  });
  if (!existing) return { error: "Territorio no encontrado" };

  await prisma.asignacionRegla.delete({ where: { id } });

  await logAudit({
    userId: session.user.id,
    accion: "ELIMINAR",
    entidad: "AsignacionRegla",
    entidadId: id,
    detalle: existing.nombre || existing.choferId,
  });

  revalidatePath("/admin/asignacion");
  return { success: true };
}

export async function toggleAsignacionRegla(id: string, activo: boolean) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const existing = await prisma.asignacionRegla.findFirst({
    where: { id, logisticaId },
  });
  if (!existing) return { error: "Territorio no encontrado" };

  await prisma.asignacionRegla.update({
    where: { id },
    data: { activo },
  });

  revalidatePath("/admin/asignacion");
  return { success: true };
}

/**
 * Carga actual por chofer para balancear: paradas abiertas en sus rutas
 * PLANIFICADA o EN_CURSO del día que se está asignando (YYYY-MM-DD AR).
 */
async function loadCargaDia(logisticaId: string, fechaKey: string) {
  const envios = await prisma.envio.findMany({
    where: {
      ...envioWhereLogistica(logisticaId),
      estado: { in: ["ASIGNADO", "EN_CAMINO"] },
      ruta: {
        fecha: dayRangeAr(fechaKey),
        estado: { in: ["PLANIFICADA", "EN_CURSO"] },
        finishedAt: null,
      },
    },
    select: { ruta: { select: { choferId: true } } },
  });

  const map = new Map<string, number>();
  for (const e of envios) {
    const choferId = e.ruta?.choferId;
    if (!choferId) continue;
    map.set(choferId, (map.get(choferId) ?? 0) + 1);
  }
  return map;
}

export type PreviewAsignacionView = {
  asignaciones: {
    choferId: string;
    choferNombre: string;
    envioIds: string[];
    count: number;
  }[];
  sinZona: string[];
  sinRegla: string[];
  overlap: number;
  totalAsignables: number;
  /** Día para el que se calculó (la carga de cada chofer depende del día). */
  dia: DiaPlan;
};

export async function previewAsignacionPorReglas(input: {
  envioIds?: string[];
  /** Hoy (default) o mañana: define qué rutas cuentan como carga actual. */
  dia?: DiaPlan;
}): Promise<{ error: string } | { success: true; preview: PreviewAsignacionView }> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (input.dia !== undefined && !isDiaPlan(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }
  const dia: DiaPlan = input.dia ?? "hoy";

  const estadosPendientes: EstadoEnvio[] = ["PENDIENTE", "REPROGRAMADO"];
  const whereBase = {
    ...envioWhereLogistica(logisticaId),
    estado: { in: estadosPendientes },
    rutaId: null,
  };

  const enviosRaw = await prisma.envio.findMany({
    where:
      input.envioIds && input.envioIds.length > 0
        ? { ...whereBase, id: { in: input.envioIds } }
        : whereBase,
    select: { id: true, direccion: true, lat: true, lng: true },
    take: 500,
  });

  if (enviosRaw.length === 0) {
    return { error: "No hay envíos pendientes para asignar" };
  }

  // Territorios necesitan GPS: completar coords faltantes antes del match
  const missingCoords = enviosRaw.filter(
    (e) => e.lat == null || e.lng == null,
  );
  const envios =
    missingCoords.length > 0
      ? await ensureEnviosCoords(enviosRaw)
      : enviosRaw;

  const [reglasDb, carga, choferes] = await Promise.all([
    prisma.asignacionRegla.findMany({
      where: { logisticaId, activo: true, chofer: { activo: true } },
      select: {
        id: true,
        choferId: true,
        polygon: true,
        prioridad: true,
        miembros: {
          where: { chofer: { activo: true } },
          select: { choferId: true },
        },
      },
    }),
    loadCargaDia(logisticaId, fechaKeyDePlan(dia)),
    prisma.chofer.findMany({
      where: { ...choferWhereLogistica(logisticaId), activo: true },
      select: { id: true, user: { select: { nombre: true } } },
    }),
  ]);

  const reglas = reglasDb.flatMap((r) => {
    const polygon = parsePolygonJson(r.polygon);
    if (!polygon) return [];
    const ids =
      r.miembros.length > 0
        ? r.miembros.map((m) => m.choferId)
        : [r.choferId];
    return ids.map((choferId) => ({
      id: `${r.id}:${choferId}`,
      choferId,
      polygon,
      prioridad: r.prioridad,
    }));
  });

  if (reglas.length === 0) {
    return {
      error: "No hay territorios dibujados. Configuralos en Asignación.",
    };
  }

  const raw = buildPreviewAsignacion({
    envios,
    reglas,
    cargaInicialByChofer: carga,
  });

  const nombreById = new Map(
    choferes.map((c) => [c.id, c.user.nombre] as const),
  );

  const preview: PreviewAsignacionView = {
    asignaciones: raw.asignaciones.map((a) => ({
      choferId: a.choferId,
      choferNombre: nombreById.get(a.choferId) ?? "Chofer",
      envioIds: a.envioIds,
      count: a.envioIds.length,
    })),
    sinZona: raw.sinCoords,
    sinRegla: raw.sinRegla,
    overlap: raw.overlap.length,
    totalAsignables: raw.asignaciones.reduce((n, a) => n + a.envioIds.length, 0),
    dia,
  };

  return { success: true, preview };
}

export async function aplicarAsignacionPorReglas(input: {
  asignaciones: { choferId: string; envioIds: string[] }[];
  /** Ruta de hoy (default) o de mañana. */
  dia?: DiaPlan;
}) {
  const session = await requireAdminWriteAction();

  if (!input.asignaciones.length) {
    return { error: "Nada para asignar" };
  }
  if (input.dia !== undefined && !isDiaPlan(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }
  const dia: DiaPlan = input.dia ?? "hoy";

  let total = 0;
  const errors: string[] = [];

  for (const group of input.asignaciones) {
    if (group.envioIds.length === 0) continue;
    const result = await asignarEnviosAChofer({
      choferId: group.choferId,
      envioIds: group.envioIds,
      dia,
    });
    if (result.error) {
      errors.push(result.error);
      continue;
    }
    total += result.count ?? group.envioIds.length;
  }

  if (total === 0 && errors.length > 0) {
    return { error: errors[0]! };
  }

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "AsignacionRegla",
    entidadId: "aplicar",
    detalle: `Asignación auto: ${total} envío(s) para ${diaPlanFrase(dia)}`,
  });

  revalidatePath("/admin/envios");
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/inicio");
  return {
    success: true,
    count: total,
    partialErrors: errors.length > 0 ? errors : undefined,
  };
}
