import type { EstadoEnvio } from "@/generated/prisma/client";

const TERMINALES: EstadoEnvio[] = ["ENTREGADO", "FALLIDO"];

/** Idempotencia offline/sync: ya está en el estado final pedido. */
export function isMarcarEventoIdempotent(
  estadoActual: EstadoEnvio,
  estadoObjetivo: Extract<EstadoEnvio, "ENTREGADO" | "FALLIDO">,
): boolean {
  return estadoActual === estadoObjetivo && TERMINALES.includes(estadoActual);
}

export function canMarcarEntrega(
  estadoActual: EstadoEnvio,
  estadoObjetivo: "ENTREGADO" | "FALLIDO",
): { ok: true } | { ok: false; error: string } {
  if (isMarcarEventoIdempotent(estadoActual, estadoObjetivo)) {
    return { ok: true };
  }

  if (estadoObjetivo === "ENTREGADO") {
    if (estadoActual !== "EN_CAMINO" && estadoActual !== "ASIGNADO") {
      return { ok: false, error: "Parada no disponible para entregar" };
    }
    return { ok: true };
  }

  if (TERMINALES.includes(estadoActual) && estadoActual !== estadoObjetivo) {
    return { ok: false, error: "La parada ya fue cerrada con otro resultado" };
  }

  return { ok: true };
}
