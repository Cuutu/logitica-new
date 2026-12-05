"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { envioWhereLogistica } from "@/lib/tenant";
import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";
import { backfillEnvioCoords } from "@/lib/import-geocode";

/** Actions livianas del detalle — NO importar vision/IA acá. */

function parseOptionalDate(value?: string | null) {
  return parseDatetimeLocalAsAr(value);
}

export async function geocodeEnvioIfMissing(envioId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envio = await prisma.envio.findFirst({
    where: { id: envioId, ...envioWhereLogistica(logisticaId) },
    select: { id: true, direccion: true, lat: true, lng: true },
  });
  if (!envio) return { ok: false as const };

  if (envio.lat != null && envio.lng != null) {
    return { ok: true as const, lat: envio.lat, lng: envio.lng };
  }

  const coords = await geocodeAddress(envio.direccion);
  if (!coords) return { ok: false as const };

  await prisma.envio.update({
    where: { id: envio.id },
    data: { lat: coords.lat, lng: coords.lng },
  });

  return { ok: true as const, lat: coords.lat, lng: coords.lng };
}

function isLat(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= -90 && n <= 90;
}

function isLng(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= -180 && n <= 180;
}

function revalidateUbicacion(envioId: string) {
  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${envioId}`);
  revalidatePath("/admin/mapa");
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/asignacion");
}

/**
 * Envío sin ubicación: corrige la dirección y vuelve a geocodificar.
 * Si no se encuentra, NO se guarda nada (el operador puede marcar a mano).
 */
export async function corregirDireccionEnvio(input: {
  envioId: string;
  direccion: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const direccion = input.direccion?.trim() ?? "";
  if (direccion.length < 4) return { error: "Escribí la dirección completa" };
  if (direccion.length > 300) return { error: "La dirección es demasiado larga" };

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(logisticaId) },
    select: { id: true, estado: true, direccion: true, zonaManual: true },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.estado === "ENTREGADO") {
    return { error: "No se puede editar un envío ya entregado" };
  }

  const coords = await geocodeAddress(direccion);
  if (!coords) {
    return {
      error:
        "No encontramos esa dirección en el mapa. Probá agregar la localidad (ej. “Mitre 850, Vicente López”) o marcá el punto a mano.",
    };
  }

  await prisma.envio.update({
    where: { id: envio.id },
    data: { direccion, lat: coords.lat, lng: coords.lng },
  });

  if (!envio.zonaManual) {
    const { assignZonaToEnvio } = await import("@/lib/zonas/assign");
    await assignZonaToEnvio({ envioId: envio.id, logisticaId });
  }
  // Barrio/localidad de la dirección nueva, en segundo plano.
  if (direccion !== envio.direccion) backfillEnvioCoords([envio.id]);

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: `Dirección corregida y ubicada: ${direccion}`,
  });

  revalidateUbicacion(envio.id);
  return { success: true as const, lat: coords.lat, lng: coords.lng, direccion };
}

/** Marca a mano la ubicación (click en el mapa) y la guarda. */
export async function guardarUbicacionManualEnvio(input: {
  envioId: string;
  lat: number;
  lng: number;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!isLat(input.lat) || !isLng(input.lng)) {
    return { error: "Ubicación inválida" };
  }

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(logisticaId) },
    select: { id: true, estado: true, zonaManual: true },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.estado === "ENTREGADO") {
    return { error: "No se puede editar un envío ya entregado" };
  }

  const lat = Math.round(input.lat * 1e6) / 1e6;
  const lng = Math.round(input.lng * 1e6) / 1e6;

  await prisma.envio.update({
    where: { id: envio.id },
    data: { lat, lng },
  });

  if (!envio.zonaManual) {
    const { assignZonaToEnvio } = await import("@/lib/zonas/assign");
    await assignZonaToEnvio({ envioId: envio.id, logisticaId });
  }

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: `Ubicación marcada a mano (${lat}, ${lng})`,
  });

  revalidateUbicacion(envio.id);
  return { success: true as const, lat, lng };
}

type UpdateEnvioInput = {
  id: string;
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  notasEntrega?: string;
  ventanaDesde?: string;
  ventanaHasta?: string;
  lat?: number | null;
  lng?: number | null;
  zonaId?: string | null;
  zonaManual?: boolean;
};

export async function updateEnvio(input: UpdateEnvioInput) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const existing = await prisma.envio.findFirst({
    where: { id: input.id, ...envioWhereLogistica(logisticaId) },
  });
  if (!existing) return { error: "Envío no encontrado" };

  if (existing.estado === "ENTREGADO") {
    return { error: "No se puede editar un envío ya entregado" };
  }

  if (!input.destinatario.trim() || !input.direccion.trim()) {
    return { error: "Destinatario y dirección son obligatorios" };
  }

  const direccionChanged =
    input.direccion.trim() !== existing.direccion.trim();
  const hasCoords =
    input.lat != null &&
    input.lng != null &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng);
  const coords = hasCoords
    ? { lat: input.lat!, lng: input.lng! }
    : direccionChanged
      ? await geocodeAddress(input.direccion)
      : { lat: existing.lat, lng: existing.lng };

  const lat = coords?.lat ?? (direccionChanged ? null : existing.lat);
  const lng = coords?.lng ?? (direccionChanged ? null : existing.lng);

  let zonaId = existing.zonaId;
  let zonaManual = existing.zonaManual;

  if (input.zonaManual === true && input.zonaId !== undefined) {
    const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
    const z = await resolveZonaIdForNewEnvio({
      logisticaId,
      direccion: input.direccion.trim(),
      lat,
      lng,
      zonaIdManual: input.zonaId,
    });
    zonaId = z.zonaId;
    zonaManual = true;
  } else if (
    input.zonaManual === false ||
    (!existing.zonaManual && (direccionChanged || hasCoords))
  ) {
    const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
    const z = await resolveZonaIdForNewEnvio({
      logisticaId,
      direccion: input.direccion.trim(),
      lat,
      lng,
    });
    zonaId = z.zonaId;
    zonaManual = false;
  }

  await prisma.envio.update({
    where: { id: input.id },
    data: {
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat,
      lng,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
      zonaId,
      zonaManual,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Envio",
    entidadId: input.id,
    detalle: input.destinatario.trim(),
  });

  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${input.id}`);
  revalidatePath("/admin/mapa");
  return { success: true };
}

export async function cancelarEnvio(id: string, motivo?: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envio = await prisma.envio.findFirst({
    where: { id, ...envioWhereLogistica(logisticaId) },
  });
  if (!envio) return { error: "Envío no encontrado" };

  if (envio.estado === "ENTREGADO") {
    return { error: "No se puede cancelar un envío entregado" };
  }

  await prisma.$transaction([
    prisma.eventoEnvio.create({
      data: {
        envioId: id,
        estado: "REPROGRAMADO",
        nota: motivo?.trim() || "Cancelado por operador",
      },
    }),
    prisma.envio.update({
      where: { id },
      data: {
        estado: "REPROGRAMADO",
        rutaId: null,
        orden: null,
      },
    }),
  ]);

  await logAudit({
    userId: session.user.id,
    accion: "CANCELAR",
    entidad: "Envio",
    entidadId: id,
    detalle: motivo?.trim() || "Cancelado",
  });

  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${id}`);
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/mapa");
  revalidatePath(`/seguimiento/${envio.codigo}`);
  return { success: true };
}

export async function reprogramarEnvioFallido(id: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envio = await prisma.envio.findFirst({
    where: { id, ...envioWhereLogistica(logisticaId) },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.estado !== "FALLIDO") {
    return { error: "Solo envíos fallidos se pueden reprogramar" };
  }

  await prisma.$transaction([
    prisma.eventoEnvio.create({
      data: {
        envioId: id,
        estado: "REPROGRAMADO",
        nota: "Reprogramado para nuevo intento",
      },
    }),
    prisma.envio.update({
      where: { id },
      data: {
        estado: "PENDIENTE",
        rutaId: null,
        orden: null,
      },
    }),
  ]);

  await logAudit({
    userId: session.user.id,
    accion: "REPROGRAMAR",
    entidad: "Envio",
    entidadId: id,
    detalle: envio.destinatario,
  });

  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${id}`);
  revalidatePath("/admin/rutas");
  revalidatePath("/admin");
  revalidatePath("/admin/inicio");
  return { success: true };
}
