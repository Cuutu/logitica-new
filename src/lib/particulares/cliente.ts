import "server-only";

import { prisma } from "@/lib/prisma";
import {
  CLIENTE_PARTICULARES_NOMBRE,
  CLIENTE_SYSTEM_KEY_PARTICULARES,
} from "@/lib/particulares/domain";

/**
 * Idempotente + safe ante concurrencia (unique logisticaId+systemKey).
 * No anticipa creación para todas las logísticas.
 */
export async function getOrCreateClienteParticulares(logisticaId: string) {
  const existing = await prisma.cliente.findFirst({
    where: {
      logisticaId,
      systemKey: CLIENTE_SYSTEM_KEY_PARTICULARES,
    },
  });
  if (existing) return existing;

  try {
    return await prisma.cliente.create({
      data: {
        logisticaId,
        nombre: CLIENTE_PARTICULARES_NOMBRE,
        systemKey: CLIENTE_SYSTEM_KEY_PARTICULARES,
      },
    });
  } catch {
    // Carrera: otro request creó el registro
    const again = await prisma.cliente.findFirst({
      where: {
        logisticaId,
        systemKey: CLIENTE_SYSTEM_KEY_PARTICULARES,
      },
    });
    if (!again) throw new Error("No se pudo crear cliente de particulares");
    return again;
  }
}

export function isClienteSistemaParticulares(cliente: {
  systemKey?: string | null;
}) {
  return cliente.systemKey === CLIENTE_SYSTEM_KEY_PARTICULARES;
}
