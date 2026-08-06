import type { EstadoEnvio } from "@/generated/prisma/client";

/** Estados terminales: no retroceder por webhook atrasado. */
export const TN_TERMINAL_ESTADOS: EstadoEnvio[] = [
  "ENTREGADO",
  "CANCELADO",
];

export function isTerminalEstado(estado: EstadoEnvio): boolean {
  return TN_TERMINAL_ESTADOS.includes(estado);
}

/**
 * ¿Se puede cancelar silenciosamente a CANCELADO?
 * Solo pendiente sin ruta ni asignación fuerte.
 */
export function canHardCancelEnvio(envio: {
  estado: EstadoEnvio;
  rutaId: string | null;
}): boolean {
  return (
    envio.estado === "PENDIENTE" &&
    !envio.rutaId
  );
}

/**
 * En ruta / asignado / en camino / fallido → alerta, no cancel auto.
 */
export function needsCancelAlert(envio: {
  estado: EstadoEnvio;
  rutaId: string | null;
}): boolean {
  if (envio.estado === "ENTREGADO" || envio.estado === "CANCELADO") {
    return false;
  }
  if (canHardCancelEnvio(envio)) return false;
  return (
    envio.estado === "ASIGNADO" ||
    envio.estado === "EN_CAMINO" ||
    envio.estado === "FALLIDO" ||
    envio.estado === "REPROGRAMADO" ||
    Boolean(envio.rutaId)
  );
}

export const TN_CANCEL_ALERT_MSG =
  "Pedido cancelado en Tiendanube — detener entrega";

export const TN_CANCEL_DELIVERED_MSG =
  "Inconsistencia: pedido cancelado en Tiendanube pero ya entregado en TUKIT";
