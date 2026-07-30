import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

const DESASIGNABLE = new Set(["ASIGNADO"]);

export function puedeDesasignarEstado(estado: string) {
  return DESASIGNABLE.has(estado);
}

/** Quita envíos de ruta → PENDIENTE. Solo ASIGNADO. */
export async function desasignarEnviosInTx(
  tx: Tx,
  input: {
    envioIds: string[];
    logisticaId: string;
    nota?: string;
  },
): Promise<{
  count: number;
  affectedByChofer: Map<string, number>;
  rutaIds: string[];
}> {
  const envios = await tx.envio.findMany({
    where: {
      id: { in: input.envioIds },
      cliente: { logisticaId: input.logisticaId },
    },
    select: {
      id: true,
      estado: true,
      rutaId: true,
      ruta: { select: { id: true, choferId: true } },
    },
  });

  if (envios.length !== input.envioIds.length) {
    throw new Error("Uno o más envíos no existen");
  }

  const invalid = envios.find((e) => !puedeDesasignarEstado(e.estado));
  if (invalid) {
    throw new Error("Solo se pueden desasignar envíos en estado Asignado");
  }

  const affectedByChofer = new Map<string, number>();
  const rutaIds = new Set<string>();

  for (const e of envios) {
    if (e.ruta?.choferId) {
      affectedByChofer.set(
        e.ruta.choferId,
        (affectedByChofer.get(e.ruta.choferId) ?? 0) + 1,
      );
    }
    if (e.rutaId) rutaIds.add(e.rutaId);
  }

  const ids = envios.map((e) => e.id);
  const nota = input.nota?.trim() || "Desasignado por operador";

  await tx.envio.updateMany({
    where: { id: { in: ids } },
    data: { estado: "PENDIENTE", rutaId: null, orden: null },
  });

  await tx.rutaParada.updateMany({
    where: { envioId: { in: ids }, removedAt: null },
    data: {
      removedAt: new Date(),
      estado: "CANCELADA",
    },
  });

  await tx.eventoEnvio.createMany({
    data: ids.map((envioId) => ({
      envioId,
      estado: "PENDIENTE" as const,
      nota,
    })),
  });

  return {
    count: ids.length,
    affectedByChofer,
    rutaIds: [...rutaIds],
  };
}
