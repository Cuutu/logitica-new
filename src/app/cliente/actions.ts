"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireCliente } from "@/lib/session";
import { signPayload } from "@/lib/integraciones/crypto";
import {
  isTiendanubeConfigured,
  tiendanubeAuthorizeUrl,
} from "@/lib/tiendanube/config";
import {
  isMercadolibreConfigured,
  mercadolibreAuthorizeUrl,
} from "@/lib/mercadolibre/config";
import { syncTiendanubeRecentOrders } from "@/lib/tiendanube/ingest";
import { syncMercadolibreRecentOrders } from "@/lib/mercadolibre/ingest";
import {
  extractPedidosFromImage,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import type { SpreadsheetEnvioRow } from "@/lib/import-spreadsheet";

function parseOptionalDate(value?: string | null) {
  if (!value?.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

type CreateEnvioClienteInput = {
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

export async function createEnvioCliente(input: CreateEnvioClienteInput) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!input.destinatario.trim() || !input.direccion.trim()) {
    return { error: "Destinatario y dirección son obligatorios" };
  }

  const coords =
    input.lat != null && input.lng != null
      ? { lat: input.lat, lng: input.lng }
      : await geocodeAddress(input.direccion);

  const envio = await prisma.envio.create({
    data: {
      clienteId,
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
      origen: "MANUAL",
    },
  });

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");
  void import("@/lib/notifications/envio").then((m) => m.notifyEnvioCreadoAsync(envio.id));
  return { success: true, envioId: envio.id };
}

export async function getClienteDashboardStats(clienteId: string) {
  const groups = await prisma.envio.groupBy({
    by: ["estado"],
    where: { clienteId },
    _count: { _all: true },
  });

  const counts = {
    PENDIENTE: 0,
    ASIGNADO: 0,
    EN_CAMINO: 0,
    ENTREGADO: 0,
    FALLIDO: 0,
    REPROGRAMADO: 0,
    total: 0,
  };

  for (const g of groups) {
    counts[g.estado] = g._count._all;
    counts.total += g._count._all;
  }

  return counts;
}

export async function importEnviosClienteSpreadsheet(
  rows: SpreadsheetEnvioRow[],
) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!rows.length) return { error: "No hay filas para importar" };

  const errors: string[] = [];
  let created = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 2;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Fila ${line}: faltan destinatario o dirección`);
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
        ventanaDesde: row.ventana_desde ? new Date(row.ventana_desde) : null,
        ventanaHasta: row.ventana_hasta ? new Date(row.ventana_hasta) : null,
        origen: "CSV",
      },
    });

    created++;
  }

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    created,
    errors: errors.length ? errors : undefined,
  };
}

const PORTAL_RETURN = "/cliente/integraciones";

export async function getClienteTiendanubeConnectUrl() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!isTiendanubeConfigured()) {
    return { error: "Integración Tiendanube no disponible — contactá al operador" };
  }

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: PORTAL_RETURN,
  });

  return { url: tiendanubeAuthorizeUrl(state) };
}

export async function getClienteMercadolibreConnectUrl() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!isMercadolibreConfigured()) {
    return { error: "Integración Mercado Libre no disponible — contactá al operador" };
  }

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: PORTAL_RETURN,
  });

  return { url: mercadolibreAuthorizeUrl(state) };
}

export async function syncClienteIntegracion(integracionId: string) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const integracion = await prisma.integracion.findFirst({
    where: { id: integracionId, clienteId, activa: true },
  });
  if (!integracion) return { error: "Integración no encontrada" };

  try {
    const results =
      integracion.plataforma === "MERCADOLIBRE"
        ? await syncMercadolibreRecentOrders(integracionId)
        : await syncTiendanubeRecentOrders(integracionId);

    const created = results.filter((r) => r.status === "created").length;
    const skipped = results.filter((r) => r.status === "skipped").length;

    revalidatePath("/cliente");
    revalidatePath("/cliente/envios");
    revalidatePath("/cliente/integraciones");
    return { success: true, created, skipped, total: results.length };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Sync falló",
    };
  }
}

export async function changeClientePassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await requireCliente();

  if (!input.currentPassword || input.newPassword.length < 6) {
    return { error: "Contraseña nueva mínimo 6 caracteres" };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });
  if (!user) return { error: "Usuario no encontrado" };

  const valid = await bcrypt.compare(input.currentPassword, user.password);
  if (!valid) return { error: "Contraseña actual incorrecta" };

  const hash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hash },
  });

  return { success: true };
}

export async function extractPedidosClienteScreenshot(formData: FormData) {
  await requireCliente();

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
      error: e instanceof Error ? e.message : "No se pudo analizar la imagen",
    };
  }
}

export async function importPedidosClienteScreenshot(
  pedidos: ExtractedPedido[],
) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!pedidos.length) return { error: "No hay pedidos para importar" };

  const errors: string[] = [];
  let created = 0;

  for (let i = 0; i < pedidos.length; i++) {
    const row = pedidos[i];
    const line = i + 1;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Pedido ${line}: faltan destinatario o dirección`);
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
        notasEntrega: row.notas?.trim() || null,
        origen: "CAPTURA",
      },
    });

    created++;
  }

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    created,
    errors: errors.length ? errors : undefined,
  };
}
