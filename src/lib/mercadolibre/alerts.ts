import type { EstadoEnvio } from "@/generated/prisma/client";
import type { MercadolibreShipment } from "@/lib/mercadolibre/client";

/** Prefijo estable para filtrar en admin / tablero. */
export const ML_UNMAPPED_STATUS_ALERT_PREFIX = "ML status no mapeado";

/**
 * Status de preparación: noop silencioso (sin alerta) hasta tener datos de Muff.
 * Lista conservadora — ampliar solo con substatus vistos en inbox real.
 */
export const ML_PRE_DELIVERY_SHIPMENT_STATUSES = new Set([
  "ready_to_ship",
  "handling",
]);

export function mlUnmappedStatusAlertMessage(input: {
  envioId: string;
  status: string;
  substatus?: string | null;
}) {
  const base = `${ML_UNMAPPED_STATUS_ALERT_PREFIX} · envío ${input.envioId} · status=${input.status}`;
  return input.substatus?.trim()
    ? `${base} · substatus=${input.substatus.trim()}`
    : base;
}

export function isMlUnmappedStatusAlert(
  alerta: string | null | undefined,
): boolean {
  return Boolean(
    alerta?.startsWith(ML_UNMAPPED_STATUS_ALERT_PREFIX),
  );
}

/**
 * ¿Alertar operación? Prep silenciosa; en camino/fallido cualquier hueco es riesgo.
 */
export function shouldRaiseMlUnmappedStatusAlert(
  shipment: MercadolibreShipment,
  envioEstado: EstadoEnvio,
): boolean {
  const status = shipment.status?.toLowerCase() ?? "";
  if (ML_PRE_DELIVERY_SHIPMENT_STATUSES.has(status)) {
    return false;
  }
  if (
    (envioEstado === "PENDIENTE" || envioEstado === "ASIGNADO") &&
    ML_PRE_DELIVERY_SHIPMENT_STATUSES.has(status)
  ) {
    return false;
  }
  if (envioEstado === "EN_CAMINO" || envioEstado === "FALLIDO") {
    return true;
  }
  return !ML_PRE_DELIVERY_SHIPMENT_STATUSES.has(status);
}
