import type { EstadoEnvio } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  mlUnmappedStatusAlertMessage,
  shouldRaiseMlUnmappedStatusAlert,
} from "@/lib/mercadolibre/alerts";
import { routeStopStateFromLegacy } from "@/lib/mobile-driver/routes";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import type {
  MercadolibreNotification,
  MercadolibreShipment,
} from "@/lib/mercadolibre/client";

/** Solo ENTREGADO es terminal: Flex permite segundo intento tras not_delivered. */
export const ML_TERMINAL_ESTADOS: EstadoEnvio[] = ["ENTREGADO"];

/** Cadena aproximada de status ML para detectar discrepancias sent vs status. */
const ML_SHIPMENT_STATUS_RANK: Record<string, number> = {
  ready_to_ship: 1,
  handling: 1,
  shipped: 2,
  soon_deliver: 3,
  not_delivered: 4,
  delivered: 5,
  cancelled: 99,
};

export type MlStateSyncResult =
  | {
      status: "state_applied";
      externalId: string;
      envioId: string;
      estado: EstadoEnvio;
      previousEstado: EstadoEnvio;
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

export function parseMlIsoDate(value: string | undefined | null): Date | null {
  if (!value?.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Clave de orden: "{sentMs}|{attempts}" — mayor = más nuevo. */
export function buildMlEventSortKey(
  notification: MercadolibreNotification,
  receivedAt?: Date,
): string {
  const ts =
    parseMlIsoDate(notification.sent) ??
    parseMlIsoDate(notification.received) ??
    receivedAt ??
    new Date(0);
  const attempts = notification.attempts ?? 0;
  return `${ts.getTime()}|${attempts}`;
}

export function compareMlEventSortKeys(a: string | null | undefined, b: string) {
  if (!a) return -1;
  const parse = (key: string) => {
    const [ts, attempts] = key.split("|");
    return { ts: Number(ts) || 0, attempts: Number(attempts) || 0 };
  };
  const left = a ? parse(a) : { ts: 0, attempts: 0 };
  const right = parse(b);
  if (left.ts !== right.ts) return left.ts - right.ts;
  return left.attempts - right.attempts;
}

export function buildMlEffectKey(input: {
  integracionId: string;
  envioId: string;
  topic: string;
  resource: string;
  sent: string;
  targetEstado: EstadoEnvio;
}) {
  return `${input.integracionId}|${input.envioId}|${input.topic}|${input.resource}|${input.sent}|${input.targetEstado}`;
}

export function mlShipmentStatusRank(
  status: string | undefined | null,
  substatus?: string | null,
): number {
  const sub = substatus?.toLowerCase() ?? "";
  if (sub === "out_for_delivery") return 3;
  const key = status?.toLowerCase() ?? "";
  return ML_SHIPMENT_STATUS_RANK[key] ?? 0;
}

export function inferMlRankFromEstado(estado: EstadoEnvio): number {
  switch (estado) {
    case "PENDIENTE":
    case "ASIGNADO":
    case "REPROGRAMADO":
      return 1;
    case "EN_CAMINO":
      return 3;
    case "FALLIDO":
      return 4;
    case "ENTREGADO":
      return 5;
    case "CANCELADO":
      return 99;
    default:
      return 0;
  }
}

/**
 * Regresiones de status ML que son válidas en Flex (no alertar como discrepancia).
 * Ej: reintento tras not_delivered → shipped → EN_CAMINO.
 */
export function isLegitimateFlexStatusRegression(input: {
  currentEstado: EstadoEnvio;
  incomingStatus: string;
  incomingSubstatus?: string | null;
}): boolean {
  const target = mapMercadolibreShipmentToEstado({
    id: 0,
    status: input.incomingStatus,
    substatus: input.incomingSubstatus ?? undefined,
    logistic_type: "self_service",
  });
  if (!target) return false;
  if (input.currentEstado === "FALLIDO" && target === "EN_CAMINO") {
    return true;
  }
  return false;
}

export function detectMlStatusOrderDiscrepancy(input: {
  currentEstado: EstadoEnvio;
  incomingStatus: string;
  incomingSubstatus?: string | null;
  incomingVsStored: number;
}): string | null {
  if (input.incomingVsStored > 0) return null;
  if (
    isLegitimateFlexStatusRegression({
      currentEstado: input.currentEstado,
      incomingStatus: input.incomingStatus,
      incomingSubstatus: input.incomingSubstatus,
    })
  ) {
    return null;
  }
  const incomingRank = mlShipmentStatusRank(
    input.incomingStatus,
    input.incomingSubstatus,
  );
  const currentRank = inferMlRankFromEstado(input.currentEstado);
  if (incomingRank > 0 && currentRank > 0 && incomingRank < currentRank) {
    return `status=${input.incomingStatus} rank=${incomingRank} < estado=${input.currentEstado} rank=${currentRank}`;
  }
  return null;
}

export function mapMercadolibreShipmentToEstado(
  shipment: MercadolibreShipment,
): EstadoEnvio | null {
  const status = shipment.status?.toLowerCase() ?? "";
  const substatus = shipment.substatus?.toLowerCase() ?? "";

  if (status === "delivered") return "ENTREGADO";
  if (status === "not_delivered") return "FALLIDO";
  if (status === "cancelled") return "CANCELADO";
  if (
    status === "shipped" ||
    status === "soon_deliver" ||
    substatus === "out_for_delivery"
  ) {
    return "EN_CAMINO";
  }
  return null;
}

export function formatMlShipmentEventNota(shipment: {
  status: string;
  substatus?: string | null;
}) {
  const sub = shipment.substatus?.trim();
  return `ML shipment · status=${shipment.status}${sub ? ` · substatus=${sub}` : ""}`;
}

export function shipmentIdFromResource(resource: string) {
  const parts = resource.split("/").filter(Boolean);
  const shipmentsIdx = parts.findIndex((p) => p === "shipments");
  if (shipmentsIdx >= 0 && parts[shipmentsIdx + 1]) {
    return parts[shipmentsIdx + 1]!;
  }
  return parts[parts.length - 1] ?? null;
}

async function recordMercadolibreUnmappedShipmentStatus(input: {
  integracionId: string;
  envio: {
    id: string;
    estado: EstadoEnvio;
    externalId: string | null;
    mlLastEventSortKey: string | null;
  };
  shipment: MercadolibreShipment;
  shipmentId: string;
  notification: MercadolibreNotification;
}): Promise<MlStateSyncResult> {
  const externalId = input.envio.externalId ?? input.shipmentId;
  const sortKey = buildMlEventSortKey(input.notification);
  const incomingVsStored = compareMlEventSortKeys(
    input.envio.mlLastEventSortKey,
    sortKey,
  );

  if (incomingVsStored > 0) {
    return {
      status: "state_noop",
      externalId,
      envioId: input.envio.id,
      reason: "evento_viejo",
    };
  }

  const mlStatus = input.shipment.status ?? "";
  const mlSubstatus = input.shipment.substatus ?? null;
  const shouldAlert = shouldRaiseMlUnmappedStatusAlert(
    input.shipment,
    input.envio.estado,
  );

  const alertMessage = mlUnmappedStatusAlertMessage({
    envioId: input.envio.id,
    status: mlStatus,
    substatus: mlSubstatus,
  });

  await prisma.$transaction(async (tx) => {
    await tx.envio.update({
      where: { id: input.envio.id },
      data: {
        mlShipmentId: input.shipmentId,
        mlLastEventSortKey: sortKey,
        mlLastStatus: mlStatus,
        mlLastSubstatus: mlSubstatus,
        ...(shouldAlert
          ? {
              alertaOperativa: alertMessage,
              alertaOperativaAt: new Date(),
            }
          : {}),
      },
    });

    if (shouldAlert) {
      await tx.eventoEnvio.create({
        data: {
          envioId: input.envio.id,
          estado: input.envio.estado,
          nota: formatMlShipmentEventNota({
            status: mlStatus,
            substatus: mlSubstatus,
          }),
        },
      });
    }
  });

  if (shouldAlert) {
    const payload = {
      envioId: input.envio.id,
      status: mlStatus,
      substatus: mlSubstatus,
      estadoActual: input.envio.estado,
      topic: input.notification.topic,
      resource: input.notification.resource,
    };
    console.warn("[mercadolibre] status ML no mapeado", payload);
    await logIntegracion({
      integracionId: input.integracionId,
      mensaje: "WARN ML: status no mapeado",
      detalle: JSON.stringify(payload),
    });
  }

  return {
    status: "status_unmapped",
    externalId,
    envioId: input.envio.id,
    mlStatus,
    mlSubstatus,
    alerted: shouldAlert,
  };
}

/**
 * ¿Aplicar transición de estado?
 * - Orden: solo gana evento con sort key más nuevo (incomingVsStored >= 0).
 * - Terminal: solo ENTREGADO bloquea cambios posteriores.
 * - Sin rank por estado: Flex puede volver atrás (ej. FALLIDO → EN_CAMINO).
 */
export function canTransitionMercadolibreEstado(
  current: EstadoEnvio,
  target: EstadoEnvio,
  incomingVsStored: number,
): boolean {
  if (current === target) return false;
  if (incomingVsStored > 0) return false;
  if (ML_TERMINAL_ESTADOS.includes(current)) return false;
  return true;
}

async function findEnvioForMercadolibreShipment(input: {
  integracionId: string;
  shipmentId: string;
  orderId?: number | null;
}) {
  const byShipment = await prisma.envio.findFirst({
    where: {
      integracionId: input.integracionId,
      mlShipmentId: input.shipmentId,
    },
    select: {
      id: true,
      estado: true,
      externalId: true,
      rutaId: true,
      mlLastEventSortKey: true,
    },
  });
  if (byShipment) return byShipment;

  if (input.orderId) {
    return prisma.envio.findFirst({
      where: {
        integracionId: input.integracionId,
        externalId: String(input.orderId),
      },
      select: {
        id: true,
        estado: true,
        externalId: true,
        rutaId: true,
        mlLastEventSortKey: true,
      },
    });
  }

  return null;
}

async function logMlStatusOrderWarning(input: {
  integracionId: string;
  envioId: string;
  notification: MercadolibreNotification;
  mlStatus: string;
  mlSubstatus?: string | null;
  currentEstado: EstadoEnvio;
  incomingVsStored: number;
}) {
  const detail = detectMlStatusOrderDiscrepancy({
    currentEstado: input.currentEstado,
    incomingStatus: input.mlStatus,
    incomingSubstatus: input.mlSubstatus,
    incomingVsStored: input.incomingVsStored,
  });
  if (!detail) return;

  const payload = {
    envioId: input.envioId,
    topic: input.notification.topic,
    resource: input.notification.resource,
    sent: input.notification.sent,
    attempts: input.notification.attempts,
    detail,
  };

  console.warn("[mercadolibre] discrepancia orden status vs sent", payload);

  await logIntegracion({
    integracionId: input.integracionId,
    mensaje: "WARN ML: status contradice orden temporal (sent/attempts)",
    detalle: JSON.stringify(payload),
  });
}

async function applyMercadolibreEstado(input: {
  integracionId: string;
  envio: {
    id: string;
    estado: EstadoEnvio;
    externalId: string | null;
    rutaId: string | null;
    mlLastEventSortKey: string | null;
  };
  shipmentId: string;
  targetEstado: EstadoEnvio;
  notification: MercadolibreNotification;
  inboxEventId?: string;
  eventNota: string;
  mlStatus?: string | null;
  mlSubstatus?: string | null;
}): Promise<MlStateSyncResult> {
  const externalId = input.envio.externalId ?? input.shipmentId;
  const sortKey = buildMlEventSortKey(input.notification);
  const incomingVsStored = compareMlEventSortKeys(
    input.envio.mlLastEventSortKey,
    sortKey,
  );

  if (input.mlStatus) {
    await logMlStatusOrderWarning({
      integracionId: input.integracionId,
      envioId: input.envio.id,
      notification: input.notification,
      mlStatus: input.mlStatus,
      mlSubstatus: input.mlSubstatus,
      currentEstado: input.envio.estado,
      incomingVsStored,
    });
  }

  if (
    !canTransitionMercadolibreEstado(
      input.envio.estado,
      input.targetEstado,
      incomingVsStored,
    )
  ) {
    if (input.envio.estado === input.targetEstado) {
      return {
        status: "state_noop",
        externalId,
        envioId: input.envio.id,
        reason: "ya_en_estado",
      };
    }
    if (incomingVsStored > 0) {
      return {
        status: "state_noop",
        externalId,
        envioId: input.envio.id,
        reason: "evento_viejo",
      };
    }
    if (ML_TERMINAL_ESTADOS.includes(input.envio.estado)) {
      return {
        status: "state_noop",
        externalId,
        envioId: input.envio.id,
        reason: "terminal",
      };
    }
    return {
      status: "state_noop",
      externalId,
      envioId: input.envio.id,
      reason: "sin_cambio",
    };
  }

  const effectKey = buildMlEffectKey({
    integracionId: input.integracionId,
    envioId: input.envio.id,
    topic: input.notification.topic,
    resource: input.notification.resource,
    sent: input.notification.sent ?? "",
    targetEstado: input.targetEstado,
  });

  try {
    await prisma.mercadolibreWebhookEffect.create({
      data: {
        envioId: input.envio.id,
        integracionId: input.integracionId,
        effectKey,
        targetEstado: input.targetEstado,
        mlStatus: input.mlStatus ?? null,
        mlSubstatus: input.mlSubstatus ?? null,
        inboxEventId: input.inboxEventId ?? null,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("Unique constraint") || msg.includes("P2002")) {
      return {
        status: "state_noop",
        externalId,
        envioId: input.envio.id,
        reason: "efecto_duplicado",
      };
    }
    throw err;
  }

  const previousEstado = input.envio.estado;
  const paradaEstado = routeStopStateFromLegacy(input.targetEstado);
  const rutaIdAntes = input.envio.rutaId;
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const envioData: {
      estado: EstadoEnvio;
      mlShipmentId: string;
      mlLastEventSortKey: string;
      mlLastStatus?: string | null;
      mlLastSubstatus?: string | null;
      canceladoAt?: Date;
      canceladoOrigen?: string;
      canceladoMotivo?: string;
    } = {
      estado: input.targetEstado,
      mlShipmentId: input.shipmentId,
      mlLastEventSortKey: sortKey,
      mlLastStatus: input.mlStatus ?? null,
      mlLastSubstatus: input.mlSubstatus ?? null,
    };

    if (input.targetEstado === "CANCELADO") {
      envioData.canceladoAt = now;
      envioData.canceladoOrigen = "MERCADOLIBRE";
      envioData.canceladoMotivo = "ML shipment cancelled";
    }

    await tx.envio.update({
      where: { id: input.envio.id },
      data: envioData,
    });
    await tx.eventoEnvio.create({
      data: {
        envioId: input.envio.id,
        estado: input.targetEstado,
        nota: input.eventNota,
      },
    });

    await tx.rutaParada.updateMany({
      where: { envioId: input.envio.id, removedAt: null },
      data:
        input.targetEstado === "CANCELADO"
          ? { estado: "CANCELADA", resolvedAt: now }
          : { estado: paradaEstado },
    });
  });

  if (
    rutaIdAntes &&
    (input.targetEstado === "ENTREGADO" || input.targetEstado === "CANCELADO")
  ) {
    await maybeFinalizeRutaIfCompleta(rutaIdAntes);
  }

  return {
    status: "state_applied",
    externalId,
    envioId: input.envio.id,
    estado: input.targetEstado,
    previousEstado,
  };
}

export async function syncMercadolibreEnvioFromShipment(input: {
  integracionId: string;
  shipment: MercadolibreShipment;
  notification: MercadolibreNotification;
  inboxEventId?: string;
  forceEnCamino?: boolean;
}): Promise<MlStateSyncResult> {
  const shipmentId = String(input.shipment.id);
  const envio = await findEnvioForMercadolibreShipment({
    integracionId: input.integracionId,
    shipmentId,
    orderId: input.shipment.order_id,
  });

  if (!envio) {
    return {
      status: "state_noop",
      reason: "envio_no_encontrado",
      externalId: shipmentId,
    };
  }

  const targetEstado = input.forceEnCamino
    ? "EN_CAMINO"
    : mapMercadolibreShipmentToEstado(input.shipment);

  if (!targetEstado) {
    return recordMercadolibreUnmappedShipmentStatus({
      integracionId: input.integracionId,
      envio,
      shipment: input.shipment,
      shipmentId,
      notification: input.notification,
    });
  }

  return applyMercadolibreEstado({
    integracionId: input.integracionId,
    envio,
    shipmentId,
    targetEstado,
    notification: input.notification,
    inboxEventId: input.inboxEventId,
    eventNota: formatMlShipmentEventNota(input.shipment),
    mlStatus: input.shipment.status,
    mlSubstatus: input.shipment.substatus,
  });
}

export type MercadolibreFlexHandshake = {
  shipment_id?: number | string;
  type?: string;
  status?: string;
  from_driver_id?: number | string;
  to_driver_id?: number | string;
  driver_id?: number | string;
};

/**
 * Fase 3: consultar assignment v2 y persistir cambio de transportista.
 */
export async function recordMercadolibreCarrierTransfer(_input: {
  integracionId: string;
  shipmentId: string;
  handshake: MercadolibreFlexHandshake;
}) {
  // Extension point — assignment API en Fase 3.
}

export async function syncMercadolibreEnvioFromHandshake(input: {
  integracionId: string;
  handshake: MercadolibreFlexHandshake;
  notification: MercadolibreNotification;
  inboxEventId?: string;
}): Promise<MlStateSyncResult> {
  let shipmentId = input.handshake.shipment_id;
  if (shipmentId == null) {
    const fromResource = shipmentIdFromResource(input.notification.resource);
    if (!fromResource) {
      return { status: "state_noop", reason: "handshake_sin_shipment", externalId: "" };
    }
    shipmentId = fromResource;
  }

  const sid = String(shipmentId);
  const envio = await findEnvioForMercadolibreShipment({
    integracionId: input.integracionId,
    shipmentId: sid,
  });

  if (!envio) {
    return {
      status: "state_noop",
      reason: "envio_no_encontrado",
      externalId: sid,
    };
  }

  const type = (input.handshake.type ?? input.handshake.status ?? "")
    .toLowerCase()
    .trim();
  const isTransfer =
    type.includes("transfer") ||
    input.handshake.from_driver_id != null ||
    input.handshake.to_driver_id != null;

  if (isTransfer) {
    const detail = [
      input.handshake.from_driver_id != null
        ? `from=${input.handshake.from_driver_id}`
        : null,
      input.handshake.to_driver_id != null
        ? `to=${input.handshake.to_driver_id}`
        : null,
      input.handshake.driver_id != null
        ? `driver=${input.handshake.driver_id}`
        : null,
    ]
      .filter(Boolean)
      .join(" ");

    await recordMercadolibreCarrierTransfer({
      integracionId: input.integracionId,
      shipmentId: sid,
      handshake: input.handshake,
    });

    await prisma.eventoEnvio.create({
      data: {
        envioId: envio.id,
        estado: envio.estado,
        nota: `ML transferencia transportista${detail ? ` (${detail})` : ""}`,
      },
    });

    return {
      status: "carrier_transfer",
      externalId: envio.externalId ?? sid,
      envioId: envio.id,
      detail: detail || type || "transfer",
    };
  }

  return applyMercadolibreEstado({
    integracionId: input.integracionId,
    envio,
    shipmentId: sid,
    targetEstado: "EN_CAMINO",
    notification: input.notification,
    inboxEventId: input.inboxEventId,
    eventNota: "ML flex-handshake · primer escaneo",
    mlStatus: "shipped",
    mlSubstatus: type || null,
  });
}
