import type { IntegracionProcesoResultado } from "@/generated/prisma/client";

export type TnProcessResultCode = IntegracionProcesoResultado;

export const TN_RESULT_LABELS: Record<TnProcessResultCode, string> = {
  IMPORTED: "Importado",
  UPDATED: "Actualizado",
  IGNORED_PICKUP: "Ignorado — retiro en tienda",
  IGNORED_EXTERNAL_CARRIER: "Ignorado — carrier externo",
  IGNORED_NOT_PAID: "Ignorado — no pagado",
  REQUIRES_ADDRESS_CORRECTION: "Requiere corrección de dirección",
  CANCELLED: "Cancelado",
  CANCEL_ALERT: "Cancelación — alerta operativa",
  CANCEL_INCONSISTENCY: "Cancelación post-entrega",
  RETRYABLE_ERROR: "Error reintentable",
  PERMANENT_ERROR: "Error permanente",
  DUPLICATE_NOOP: "Duplicado (sin cambios)",
  IGNORED_OTHER: "Ignorado",
};

export type TnProcessOutcome = {
  code: TnProcessResultCode;
  detail?: string;
  envioId?: string;
  externalOrderId?: string;
  fulfillmentId?: string;
};

/**
 * Clave de fulfillment a nivel orden cuando no hay FO.
 * Documentado: vacío estable, no null (unique PG).
 */
export const TN_ORDER_LEVEL_FULFILLMENT_KEY = "";

export function normalizeFulfillmentKey(
  fulfillmentId: string | null | undefined,
): string {
  return fulfillmentId?.trim() || TN_ORDER_LEVEL_FULFILLMENT_KEY;
}
