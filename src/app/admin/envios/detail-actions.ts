"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { envioWhereLogistica } from "@/lib/tenant";
import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";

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
