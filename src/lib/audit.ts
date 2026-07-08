import { prisma } from "@/lib/prisma";

export async function logAudit(input: {
  userId: string;
  accion: string;
  entidad: string;
  entidadId?: string;
  detalle?: string;
}) {
  await prisma.auditLog.create({
    data: {
      userId: input.userId,
      accion: input.accion,
      entidad: input.entidad,
      entidadId: input.entidadId ?? null,
      detalle: input.detalle ?? null,
    },
  });
}
