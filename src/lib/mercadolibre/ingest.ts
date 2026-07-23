import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  fetchMercadolibreOrder,
  fetchMercadolibreShipment,
  getMercadolibreAccessToken,
  searchMercadolibreOrderByShipment,
  searchMercadolibreOrderIds,
  type MercadolibreNotification,
  type MercadolibreOrder,
} from "@/lib/mercadolibre/client";
import { mapMercadolibreOrderToEnvio } from "@/lib/mercadolibre/mapper";
import type { EstadoEnvio } from "@/generated/prisma/client";

export type IngestResult =
  | { status: "created"; envioId: string; externalId: string }
  | { status: "skipped"; externalId: string; reason: string }
  | { status: "duplicate"; externalId: string; envioId: string }
  | { status: "cancelled"; externalId: string; envioId?: string };

async function resolveOrderForShipment(
  integracionId: string,
  sellerId: string,
  accessToken: string,
  shipmentId: string | number,
  shipmentOrderId?: number,
) {
  if (shipmentOrderId) {
    return fetchMercadolibreOrder(accessToken, shipmentOrderId);
  }

  const fromSearch = await searchMercadolibreOrderByShipment(
    sellerId,
    accessToken,
    shipmentId,
  );
  if (fromSearch) return fromSearch;

  return null;
}

export async function ingestMercadolibreOrder(
  integracionId: string,
  order: MercadolibreOrder,
): Promise<IngestResult> {
  const ctx = await getMercadolibreAccessToken(integracionId);
  if (!ctx) {
    throw new Error("Integración inactiva o inexistente");
  }

  const externalId = String(order.id);

  const existing = await prisma.envio.findFirst({
    where: { integracionId, externalId },
    select: { id: true, estado: true, rutaId: true },
  });

  if (order.status === "cancelled" || order.cancel_detail) {
    if (existing && existing.estado === "PENDIENTE" && !existing.rutaId) {
      await prisma.envio.update({
        where: { id: existing.id },
        data: { estado: "REPROGRAMADO" },
      });
      await logIntegracion({
        integracionId,
        mensaje: `Pedido ML ${externalId} cancelado → envío reprogramado`,
      });
      return { status: "cancelled", externalId, envioId: existing.id };
    }
    return { status: "skipped", externalId, reason: "Pedido cancelado" };
  }

  const shippingId = order.shipping?.id;
  if (!shippingId) {
    return { status: "skipped", externalId, reason: "Sin envío asociado" };
  }

  const shipment = await fetchMercadolibreShipment(
    ctx.accessToken,
    shippingId,
  );

  const mapped = mapMercadolibreOrderToEnvio({ order, shipment });
  if ("skipReason" in mapped) {
    return { status: "skipped", externalId, reason: mapped.skipReason };
  }

  if (existing) {
    return { status: "duplicate", externalId, envioId: existing.id };
  }

  const coords =
    mapped.lat != null && mapped.lng != null
      ? { lat: mapped.lat, lng: mapped.lng }
      : await geocodeAddress(mapped.direccion);

  const envio = await prisma.envio.create({
    data: {
      clienteId: ctx.integracion.clienteId,
      integracionId,
      externalId,
      origen: "MERCADOLIBRE",
      destinatario: mapped.destinatario,
      telefono: mapped.telefono,
      email: mapped.email,
      direccion: mapped.direccion,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: mapped.notasEntrega,
      estado: "PENDIENTE" satisfies EstadoEnvio,
    },
  });

  await prisma.integracion.update({
    where: { id: integracionId },
    data: { ultimoSync: new Date() },
  });

  await logIntegracion({
    integracionId,
    mensaje: `Envío creado desde pedido ML #${externalId}`,
    detalle: envio.id,
  });

  backfillEnvioCoords([envio.id]);

  return { status: "created", envioId: envio.id, externalId };
}

export async function ingestMercadolibreOrderById(
  integracionId: string,
  orderId: string | number,
) {
  const ctx = await getMercadolibreAccessToken(integracionId);
  if (!ctx) throw new Error("Integración inactiva");

  const order = await fetchMercadolibreOrder(ctx.accessToken, orderId);
  return ingestMercadolibreOrder(integracionId, order);
}

export async function ingestMercadolibreShipmentById(
  integracionId: string,
  shipmentId: string | number,
) {
  const ctx = await getMercadolibreAccessToken(integracionId);
  if (!ctx) throw new Error("Integración inactiva");

  const shipment = await fetchMercadolibreShipment(
    ctx.accessToken,
    shipmentId,
  );

  const order = await resolveOrderForShipment(
    integracionId,
    ctx.integracion.storeId,
    ctx.accessToken,
    shipmentId,
    shipment.order_id,
  );

  if (!order) {
    return {
      status: "skipped" as const,
      externalId: String(shipmentId),
      reason: "No se encontró pedido para el shipment",
    };
  }

  return ingestMercadolibreOrder(integracionId, order);
}

export async function syncMercadolibreRecentOrders(integracionId: string) {
  const ctx = await getMercadolibreAccessToken(integracionId);
  if (!ctx) throw new Error("Integración inactiva");

  const since = new Date();
  since.setDate(since.getDate() - 7);

  const orderIds = await searchMercadolibreOrderIds(
    ctx.integracion.storeId,
    ctx.accessToken,
    { from: since.toISOString() },
  );

  const results: IngestResult[] = [];
  for (const orderId of orderIds) {
    try {
      const order = await fetchMercadolibreOrder(ctx.accessToken, orderId);
      results.push(await ingestMercadolibreOrder(integracionId, order));
    } catch (err) {
      await logIntegracion({
        integracionId,
        nivel: "ERROR",
        mensaje: `Error pedido ML ${orderId}`,
        detalle: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await prisma.integracion.update({
    where: { id: integracionId },
    data: { ultimoSync: new Date() },
  });

  return results;
}

function parseResourceId(resource: string) {
  const parts = resource.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? null;
}

export async function handleMercadolibreWebhook(
  notification: MercadolibreNotification,
) {
  const sellerId = String(notification.user_id);
  const integracion = await prisma.integracion.findUnique({
    where: {
      plataforma_storeId: {
        plataforma: "MERCADOLIBRE",
        storeId: sellerId,
      },
    },
  });

  if (!integracion?.activa) {
    return { ok: false, error: "Integración no encontrada o inactiva" };
  }

  const topic = notification.topic ?? "";
  const resourceId = parseResourceId(notification.resource ?? "");

  if (!resourceId) {
    return { ok: false, error: "Recurso inválido" };
  }

  try {
    if (topic === "orders_v2" || topic === "orders") {
      const result = await ingestMercadolibreOrderById(
        integracion.id,
        resourceId,
      );
      return { ok: true, result };
    }

    if (
      topic === "shipments" ||
      topic === "flex-handshakes" ||
      topic.startsWith("shipments")
    ) {
      const result = await ingestMercadolibreShipmentById(
        integracion.id,
        resourceId,
      );
      return { ok: true, result };
    }

    await logIntegracion({
      integracionId: integracion.id,
      mensaje: `Webhook ML ignorado: ${topic}`,
      detalle: notification.resource,
    });

    return { ok: true, ignored: true };
  } catch (err) {
    await logIntegracion({
      integracionId: integracion.id,
      nivel: "ERROR",
      mensaje: `Webhook ML falló (${topic})`,
      detalle: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
