import type { EstadoEnvio } from "@/generated/prisma/client";

export const ESTADOS_ABIERTOS: EstadoEnvio[] = [
  "PENDIENTE",
  "ASIGNADO",
  "EN_CAMINO",
  "REPROGRAMADO",
];

export function isEnvioAbierto(estado: EstadoEnvio) {
  return ESTADOS_ABIERTOS.includes(estado);
}
