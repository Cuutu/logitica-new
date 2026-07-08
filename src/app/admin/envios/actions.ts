"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  clienteWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import {
  extractPedidosFromImage,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import type { EstadoEnvio } from "@/generated/prisma/client";

function parseOptionalDate(value?: string | null) {
  if (!value?.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

type CreateEnvioInput = {
  clienteId: string;
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  notasEntrega?: string;
  ventanaDesde?: string;
  ventanaHasta?: string;
  lat?: number | null;
  lng?: number | null;
};

export async function createEnvio(input: CreateEnvioInput) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.clienteId || !input.destinatario.trim() || !input.direccion.trim()) {
    return { error: "Cliente, destinatario y dirección son obligatorios" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  const coords =
    input.lat != null && input.lng != null
      ? { lat: input.lat, lng: input.lng }
      : await geocodeAddress(input.direccion);

  const envio = await prisma.envio.create({
    data: {
      clienteId: input.clienteId,
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: envio.destinatario,
  });

  revalidatePath("/admin/envios");
  revalidatePath("/admin");
  void import("@/lib/notifications/envio").then((m) => m.notifyEnvioCreadoAsync(envio.id));
  return { success: true };
}

export type CsvEnvioRow = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  cliente: string;
  ventana_desde?: string;
  ventana_hasta?: string;
};

export async function importEnviosCsv(rows: CsvEnvioRow[]) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!rows.length) {
    return { error: "No hay filas para importar" };
  }

  const clientes = await prisma.cliente.findMany({
    where: clienteWhereLogistica(logisticaId),
  });
  const clienteMap = new Map(
    clientes.map((c) => [c.nombre.toLowerCase().trim(), c.id]),
  );

  const errors: string[] = [];
  let created = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 2;

    if (!row.destinatario?.trim() || !row.direccion?.trim() || !row.cliente?.trim()) {
      errors.push(`Fila ${line}: faltan destinatario, dirección o cliente`);
      continue;
    }

    const clienteId = clienteMap.get(row.cliente.toLowerCase().trim());
    if (!clienteId) {
      errors.push(`Fila ${line}: cliente "${row.cliente}" no existe`);
      continue;
    }

    const coords = await geocodeAddress(row.direccion);

    await prisma.envio.create({
      data: {
        clienteId,
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        ventanaDesde: parseOptionalDate(row.ventana_desde),
        ventanaHasta: parseOptionalDate(row.ventana_hasta),
        origen: "CSV",
      },
    });

    created++;
  }

  if (created > 0) {
    await logAudit({
      userId: session.user.id,
      accion: "IMPORTAR_CSV",
      entidad: "Envio",
      detalle: `${created} envío(s)`,
    });
  }

  revalidatePath("/admin/envios");
  revalidatePath("/admin");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    success: true,
    created,
    errors: errors.length ? errors : undefined,
  };
}

export async function getClientesForSelect() {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  return prisma.cliente.findMany({
    where: clienteWhereLogistica(logisticaId),
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true },
  });
}

export type ExtractedPedidoRow = ExtractedPedido;

export async function extractPedidosFromScreenshot(formData: FormData) {
  await requireAdminWriteAction();

  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return { error: "Subí una imagen (PNG, JPG o WEBP)" };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const pedidos = await extractPedidosFromImage(
      buffer,
      file.type || "image/png",
    );

    if (!pedidos.length) {
      return { error: "No se detectaron pedidos en la imagen" };
    }

    return { success: true as const, pedidos };
  } catch (e) {
    if (e instanceof Error && e.message === "NO_VISION_PROVIDER") {
      return {
        error:
          "Falta OPENAI_API_KEY o GEMINI_API_KEY en el servidor para leer capturas",
      };
    }
    return {
      error:
        e instanceof Error ? e.message : "No se pudo analizar la imagen",
    };
  }
}

export async function importPedidosFromScreenshot(input: {
  clienteId: string;
  pedidos: ExtractedPedidoRow[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.clienteId) {
    return { error: "Seleccioná un cliente" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) {
    return { error: "Cliente no encontrado" };
  }

  if (!input.pedidos.length) {
    return { error: "No hay pedidos para importar" };
  }

  const errors: string[] = [];
  let created = 0;

  for (let i = 0; i < input.pedidos.length; i++) {
    const row = input.pedidos[i];
    const line = i + 1;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Pedido ${line}: faltan destinatario o dirección`);
      continue;
    }

    const coords = await geocodeAddress(row.direccion);

    await prisma.envio.create({
      data: {
        clienteId: input.clienteId,
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        notasEntrega: row.notas?.trim() || null,
        origen: "CAPTURA",
      },
    });

    created++;
  }

  if (created > 0) {
    await logAudit({
      userId: session.user.id,
      accion: "IMPORTAR_SCREENSHOT",
      entidad: "Envio",
      detalle: `${created} envío(s) — ${cliente.nombre}`,
    });
  }

  revalidatePath("/admin/envios");
  revalidatePath("/admin");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    success: true,
    created,
    errors: errors.length ? errors : undefined,
  };
}

export type EnviosFilters = {
  estado?: EstadoEnvio;
  clienteId?: string;
  fecha?: string;
  q?: string;
};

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

  await prisma.envio.update({
    where: { id: input.id },
    data: {
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat: coords?.lat ?? (direccionChanged ? null : existing.lat),
      lng: coords?.lng ?? (direccionChanged ? null : existing.lng),
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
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
  return { success: true };
}
