import { prisma } from "@/lib/prisma";

import { logIntegracion } from "@/lib/integraciones/log";

import {

  cancelPedidoStaging,

  findPedidoByExternal,

  upsertPedidoStaging,

} from "@/lib/integraciones/pedido-staging";

import {

  fetchMercadolibreNotificationResource,

  fetchMercadolibreOrder,

  fetchMercadolibreShipment,

  getMercadolibreAccessToken,

  searchMercadolibreOrderByShipment,

  searchMercadolibreOrderIds,

  type MercadolibreNotification,

  type MercadolibreOrder,

} from "@/lib/mercadolibre/client";

import { mapMercadolibreOrderToEnvio } from "@/lib/mercadolibre/mapper";

import {

  type MercadolibreFlexHandshake,

  type MlStateSyncResult,

  shipmentIdFromResource,

  syncMercadolibreEnvioFromHandshake,

  syncMercadolibreEnvioFromShipment,

} from "@/lib/mercadolibre/state-sync";



export type IngestResult =

  | { status: "created"; pedidoId: string; externalId: string }

  | { status: "updated"; pedidoId: string; externalId: string }

  | { status: "skipped"; externalId: string; reason: string }

  | { status: "duplicate"; externalId: string; pedidoId?: string; envioId?: string }

  | { status: "cancelled"; externalId: string; envioId?: string; pedidoId?: string }

  | {

      status: "state_applied";

      externalId: string;

      envioId: string;

      estado: string;

    }

  | {

      status: "state_noop";

      externalId?: string;

      envioId?: string;

      reason: string;

    }

  | {

      status: "carrier_transfer";

      externalId: string;

      envioId: string;

      detail: string;

    }

  | {

      status: "status_unmapped";

      externalId: string;

      envioId: string;

      mlStatus: string;

      mlSubstatus?: string | null;

      alerted: boolean;

    };



function mapMlSyncToIngestResult(sync: MlStateSyncResult): IngestResult {

  if (sync.status === "state_applied") {

    return {

      status: "state_applied",

      externalId: sync.externalId,

      envioId: sync.envioId,

      estado: sync.estado,

    };

  }

  if (sync.status === "carrier_transfer") {

    return {

      status: "carrier_transfer",

      externalId: sync.externalId,

      envioId: sync.envioId,

      detail: sync.detail,

    };

  }

  if (sync.status === "status_unmapped") {

    return {

      status: "status_unmapped",

      externalId: sync.externalId,

      envioId: sync.envioId,

      mlStatus: sync.mlStatus,

      mlSubstatus: sync.mlSubstatus,

      alerted: sync.alerted,

    };

  }

  return {

    status: "state_noop",

    externalId: sync.externalId,

    envioId: sync.envioId,

    reason: sync.reason,

  };

}



function syntheticShipmentNotification(input: {

  shipmentId: string | number;

  userId: string | number;

  topic?: string;

}): MercadolibreNotification {

  return {

    resource: `/shipments/${input.shipmentId}`,

    user_id: Number(input.userId),

    topic: input.topic ?? "shipments",

    sent: new Date().toISOString(),

    attempts: 0,

  };

}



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

  notification?: MercadolibreNotification,

  inboxEventId?: string,

): Promise<IngestResult> {

  const ctx = await getMercadolibreAccessToken(integracionId);

  if (!ctx) {

    throw new Error("Integración inactiva o inexistente");

  }



  const externalId = String(order.id);



  const existingEnvio = await prisma.envio.findFirst({

    where: { integracionId, externalId },

    select: { id: true, estado: true, rutaId: true },

  });



  const existingPedido = await findPedidoByExternal(

    integracionId,

    externalId,

    "",

  );



  if (order.status === "cancelled" || order.cancel_detail) {

    if (existingPedido) {

      const result = await cancelPedidoStaging(

        existingPedido,

        `Cancelado en ML #${externalId}`,

      );

      if (result === "cancelled") {

        await logIntegracion({

          integracionId,

          mensaje: `Pedido ML ${externalId} cancelado en bandeja`,

        });

        return {

          status: "cancelled",

          externalId,

          pedidoId: existingPedido.id,

        };

      }

    }



    if (

      existingEnvio &&

      existingEnvio.estado === "PENDIENTE" &&

      !existingEnvio.rutaId

    ) {

      await prisma.envio.update({

        where: { id: existingEnvio.id },

        data: { estado: "REPROGRAMADO" },

      });

      await logIntegracion({

        integracionId,

        mensaje: `Pedido ML ${externalId} cancelado → envío reprogramado`,

      });

      return { status: "cancelled", externalId, envioId: existingEnvio.id };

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



  if (existingEnvio) {

    const notif =

      notification ??

      syntheticShipmentNotification({

        shipmentId: shippingId,

        userId: ctx.integracion.storeId,

        topic: "orders_v2",

      });

    const sync = await syncMercadolibreEnvioFromShipment({

      integracionId,

      shipment,

      notification: notif,

      inboxEventId,

    });

    return mapMlSyncToIngestResult(sync);

  }



  const staged = await upsertPedidoStaging({

    clienteId: ctx.integracion.clienteId,

    integracionId,

    plataforma: "MERCADOLIBRE",

    externalId,

    externalFulfillmentId: "",

    externalOrderNumber: externalId,

    destinatario: mapped.destinatario,

    telefono: mapped.telefono,

    email: mapped.email,

    direccion: mapped.direccion,

    notasEntrega: mapped.notasEntrega,

  });



  await prisma.integracion.update({

    where: { id: integracionId },

    data: { ultimoSync: new Date() },

  });



  if (staged.kind === "created") {

    await logIntegracion({

      integracionId,

      mensaje: `Pedido ML #${externalId} en bandeja`,

      detalle: staged.pedido.id,

    });

    return {

      status: "created",

      pedidoId: staged.pedido.id,

      externalId,

    };

  }



  if (staged.kind === "updated") {

    return {

      status: "updated",

      pedidoId: staged.pedido.id,

      externalId,

    };

  }



  return {

    status: "duplicate",

    externalId,

    pedidoId: staged.pedido.id,

  };

}



export async function ingestMercadolibreOrderById(

  integracionId: string,

  orderId: string | number,

  notification?: MercadolibreNotification,

  inboxEventId?: string,

) {

  const ctx = await getMercadolibreAccessToken(integracionId);

  if (!ctx) throw new Error("Integración inactiva");



  const order = await fetchMercadolibreOrder(ctx.accessToken, orderId);

  return ingestMercadolibreOrder(

    integracionId,

    order,

    notification,

    inboxEventId,

  );

}



export async function syncMercadolibreShipmentWebhook(

  integracionId: string,

  shipmentId: string | number,

  notification: MercadolibreNotification,

  inboxEventId?: string,

): Promise<IngestResult> {

  const ctx = await getMercadolibreAccessToken(integracionId);

  if (!ctx) throw new Error("Integración inactiva");



  const shipment = await fetchMercadolibreShipment(

    ctx.accessToken,

    shipmentId,

  );



  const sync = await syncMercadolibreEnvioFromShipment({

    integracionId,

    shipment,

    notification,

    inboxEventId,

  });



  if (sync.status === "state_noop" && sync.reason === "envio_no_encontrado") {

    const order = await resolveOrderForShipment(

      integracionId,

      ctx.integracion.storeId,

      ctx.accessToken,

      shipmentId,

      shipment.order_id,

    );

    if (order) {

      return ingestMercadolibreOrder(

        integracionId,

        order,

        notification,

        inboxEventId,

      );

    }

    return {

      status: "skipped",

      externalId: String(shipmentId),

      reason: "No se encontró pedido para el shipment",

    };

  }



  return mapMlSyncToIngestResult(sync);

}



export async function syncMercadolibreHandshakeWebhook(

  integracionId: string,

  notification: MercadolibreNotification,

  inboxEventId?: string,

): Promise<IngestResult> {

  const ctx = await getMercadolibreAccessToken(integracionId);

  if (!ctx) throw new Error("Integración inactiva");



  let handshake: MercadolibreFlexHandshake | null = null;

  try {

    handshake = await fetchMercadolibreNotificationResource<

      MercadolibreFlexHandshake

    >(ctx.accessToken, notification.resource);

  } catch {

    handshake = null;

  }



  const shipmentId =

    handshake?.shipment_id ?? shipmentIdFromResource(notification.resource);



  if (!handshake) {

    handshake = { shipment_id: shipmentId ?? undefined };

  }



  if (!shipmentId) {

    return {

      status: "skipped",

      externalId: "",

      reason: "handshake_sin_shipment",

    };

  }



  const sync = await syncMercadolibreEnvioFromHandshake({

    integracionId,

    handshake,

    notification,

    inboxEventId,

  });



  if (sync.status === "state_noop" && sync.reason === "envio_no_encontrado") {

    return syncMercadolibreShipmentWebhook(

      integracionId,

      shipmentId,

      notification,

      inboxEventId,

    );

  }



  return mapMlSyncToIngestResult(sync);

}



/** @deprecated Usar syncMercadolibreShipmentWebhook */

export async function ingestMercadolibreShipmentById(

  integracionId: string,

  shipmentId: string | number,

) {

  const ctx = await getMercadolibreAccessToken(integracionId);

  if (!ctx) throw new Error("Integración inactiva");



  return syncMercadolibreShipmentWebhook(

    integracionId,

    shipmentId,

    syntheticShipmentNotification({

      shipmentId,

      userId: ctx.integracion.storeId,

    }),

  );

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

  options?: { inboxEventId?: string },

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

  const inboxEventId = options?.inboxEventId;



  if (!resourceId) {

    return { ok: false, error: "Recurso inválido" };

  }



  try {

    if (topic === "orders_v2" || topic === "orders") {

      const result = await ingestMercadolibreOrderById(

        integracion.id,

        resourceId,

        notification,

        inboxEventId,

      );

      return { ok: true, result };

    }



    if (topic === "flex-handshakes" || topic.startsWith("flex-handshake")) {

      const result = await syncMercadolibreHandshakeWebhook(

        integracion.id,

        notification,

        inboxEventId,

      );

      return { ok: true, result };

    }



    if (topic === "shipments" || topic.startsWith("shipments")) {

      const result = await syncMercadolibreShipmentWebhook(

        integracion.id,

        resourceId,

        notification,

        inboxEventId,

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


