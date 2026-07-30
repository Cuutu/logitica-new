import { prisma } from "@/lib/prisma";
import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { isEnvioAbierto } from "@/lib/rutas/pendientes";

type Db = Prisma.TransactionClient | typeof prisma;

export function isRutaEnviosCompleta(
  envios: { estado: EstadoEnvio }[],
): boolean {
  return envios.length > 0 && !envios.some((e) => isEnvioAbierto(e.estado));
}

/**
 * Marca la ruta como FINALIZADA si todas las paradas están cerradas
 * (entregado, fallido, etc.) y la ruta sigue EN_CURSO.
 */
export async function maybeFinalizeRutaIfCompleta(
  rutaId: string,
  db: Db = prisma,
): Promise<boolean> {
  const ruta = await db.ruta.findUnique({
    where: { id: rutaId },
    select: {
      id: true,
      estado: true,
      envios: { select: { estado: true } },
    },
  });

  if (!ruta || ruta.estado !== "EN_CURSO") return false;
  if (ruta.envios.length === 0) return false;

  if (!isRutaEnviosCompleta(ruta.envios)) return false;

  await db.ruta.update({
    where: { id: rutaId },
    data: {
      estado: "FINALIZADA",
      finishedAt: new Date(),
    },
  });

  return true;
}
