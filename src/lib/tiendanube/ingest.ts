import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { decryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  fetchTiendanubeOrder,
  fetchTiendanubeOrders,
  type TiendanubeOrder,
} from "@/lib/tiendanube/client";
import { mapTiendanubeOrderToEnvio } from "@/lib/tiendanube/mapper";
import type { EstadoEnvio } from "@/generated/prisma/client";

export type IngestResult =
  | { status: "created"; envioId: string; externalId: string }
  | { status: "skipped"; externalId: string; reason: string }
  | { status: "duplicate"; externalId: string; envioId: string }
  | { status: "cancelled"; externalId: string; envioId?: string };

async function getAccessToken(integracionId: string) {
  const row = await prisma.integracion.findUnique({
    where: { id: integracionId },
  });
  if (!row || !row.activa) return null;
  return {
    integracion: row,
    accessToken: decryptSecret(row.accessToken),
  };
}

export async function ingestTiendanubeOrder(
  integracionId: string,
  order: TiendanubeOrder,
): Promise<IngestResult> {
  const ctx = await getAccessToken(integracionId);
  if (!ctx) {
    throw new Error("Integración inactiva o inexistente");
  }

  const externalId = String(order.id);

  const existing = await prisma.envio.findFirst({
    where: { integracionId, externalId },
    select: { id: true, estado: true, rutaId: true },
  });

  if (order.status === "cancelled" || order.cancelled_at) {
    if (existing && existing.estado === "PENDIENTE" && !existing.rutaId) {
      await prisma.envio.update({
        where: { id: existing.id },
        data: { estado: "REPROGRAMADO" },
      });
      await logIntegracion({
        integracionId,
        mensaje: `Pedido ${externalId} cancelado → envío reprogramado`,
      });
      return { status: "cancelled", externalId, envioId: existing.id };
    }
    return { status: "skipped", externalId, reason: "Pedido cancelado" };
  }

  const mapped = mapTiendanubeOrderToEnvio(order);
  if ("skipReason" in mapped) {
    return { status: "skipped", externalId, reason: mapped.skipReason };
  }

  if (existing) {
    return { status: "duplicate", externalId, envioId: existing.id };
  }

  const coords = await geocodeAddress(mapped.direccion);

  const envio = await prisma.envio.create({
    data: {
      clienteId: ctx.integracion.clienteId,
      integracionId,
      externalId,
      origen: "TIENDANUBE",
      destinatario: mapped.destinatario,
      telefono: mapped.telefono,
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
    mensaje: `Envío creado desde pedido #${order.number ?? externalId}`,
    detalle: envio.id,
  });

  void import("@/lib/notifications/envio").then((m) =>
    m.notifyEnvioCreadoAsync(envio.id),
  );

  backfillEnvioCoords([envio.id]);

  return { status: "created", envioId: envio.id, externalId };
}

export async function ingestTiendanubeOrderById(
  integracionId: string,
  orderId: string | number,
) {
  const ctx = await getAccessToken(integracionId);
  if (!ctx) throw new Error("Integración inactiva");

  const order = await fetchTiendanubeOrder(
    ctx.integracion.storeId,
    ctx.accessToken,
    orderId,
  );

  return ingestTiendanubeOrder(integracionId, order);
}

export async function syncTiendanubeRecentOrders(integracionId: string) {
  const ctx = await getAccessToken(integracionId);
  if (!ctx) throw new Error("Integración inactiva");

  const since = new Date();
  since.setDate(since.getDate() - 7);

  const orders = await fetchTiendanubeOrders(
    ctx.integracion.storeId,
    ctx.accessToken,
    { since: since.toISOString() },
  );

  const results: IngestResult[] = [];
  for (const order of orders) {
    try {
      results.push(await ingestTiendanubeOrder(integracionId, order));
    } catch (err) {
      await logIntegracion({
        integracionId,
        nivel: "ERROR",
        mensaje: `Error pedido ${order.id}`,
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

export async function handleTiendanubeWebhook(
  integracionId: string,
  payload: { store_id?: number | string; event?: string; id?: number | string },
) {
  const event = payload.event ?? "";
  const orderId = payload.id;
  if (!orderId) {
    return { ok: false, error: "Sin id de pedido" };
  }

  if (event === "order/cancelled") {
    const ctx = await getAccessToken(integracionId);
    if (!ctx) return { ok: false, error: "Integración inactiva" };
    const order = await fetchTiendanubeOrder(
      ctx.integracion.storeId,
      ctx.accessToken,
      orderId,
    );
    const result = await ingestTiendanubeOrder(integracionId, order);
    return { ok: true, result };
  }

  if (event === "order/paid") {
    const result = await ingestTiendanubeOrderById(integracionId, orderId);
    return { ok: true, result };
  }

  await logIntegracion({
    integracionId,
    mensaje: `Webhook ignorado: ${event}`,
    detalle: String(orderId),
  });

  return { ok: true, ignored: true };
}
