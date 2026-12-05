import type { PendingDelivery } from "@/lib/chofer-offline/types";
import { isLikelyNetworkError } from "@/lib/chofer-offline/utils";

/** Errores del servidor seguidos (no de red) antes de dejar de reintentar solo. */
export const MAX_INTENTOS_ERROR_SERVIDOR = 5;

/**
 * El servidor respondió y rechazó el registro (error de negocio: parada ya
 * cerrada, datos inválidos, etc.). Reintentar no lo arregla.
 */
export class SyncRechazadoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncRechazadoError";
  }
}

/**
 * red       → sin señal / request cortado: queda pendiente y se reintenta.
 * rechazado → error de negocio: se marca fallida y no se reintenta sola.
 * servidor  → excepción del servidor: se reintenta unas veces y después se marca fallida.
 */
export type ClaseErrorSync = "red" | "rechazado" | "servidor";

export function clasificarErrorSync(err: unknown): ClaseErrorSync {
  if (err instanceof SyncRechazadoError) return "rechazado";
  if (isLikelyNetworkError(err)) return "red";
  return "servidor";
}

/** Texto para el chofer cuando el servidor tiró una excepción sin mensaje útil. */
export function mensajeErrorSync(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (
    !msg ||
    msg.includes("Server Components render") ||
    msg.includes("digest") ||
    msg.includes("omitted in production")
  ) {
    return "Error del servidor al sincronizar. Se reintenta en un rato.";
  }
  return msg;
}

/** Cómo queda el item de la cola después de un intento fallido. */
export function itemTrasErrorSync(
  item: PendingDelivery,
  clase: ClaseErrorSync,
  mensaje: string,
  now: Date = new Date(),
): PendingDelivery {
  if (clase === "red") return item;

  if (clase === "rechazado") {
    return {
      ...item,
      status: "failed",
      lastError: mensaje,
      failedAt: now.toISOString(),
    };
  }

  const attempts = (item.attempts ?? 0) + 1;
  if (attempts >= MAX_INTENTOS_ERROR_SERVIDOR) {
    return {
      ...item,
      attempts,
      status: "failed",
      lastError: mensaje,
      failedAt: now.toISOString(),
    };
  }
  return { ...item, attempts, status: "pending", lastError: mensaje };
}

export function isDeliveryFailed(item: Pick<PendingDelivery, "status">) {
  return item.status === "failed";
}
