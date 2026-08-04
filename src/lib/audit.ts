import { prisma } from "@/lib/prisma";

export async function logAudit(input: {
  userId: string;
  accion: string;
  entidad: string;
  entidadId?: string;
  detalle?: string;
  /** Si no se pasa, se toma del User (admins de logística). */
  logisticaId?: string | null;
}) {
  let logisticaId = input.logisticaId;
  if (logisticaId === undefined) {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { logisticaId: true },
    });
    logisticaId = user?.logisticaId ?? null;
  }

  await prisma.auditLog.create({
    data: {
      userId: input.userId,
      logisticaId: logisticaId ?? null,
      accion: input.accion,
      entidad: input.entidad,
      entidadId: input.entidadId ?? null,
      detalle: input.detalle ?? null,
    },
  });
}
