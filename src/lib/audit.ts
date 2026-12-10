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

/** Acción de AuditLog que marca una entrega/incidencia hecha con ubicación simulada. */
export const AUDIT_ENTREGA_UBICACION_SIMULADA = "ENTREGA_UBICACION_SIMULADA";

/**
 * true si el envío fue marcado alguna vez con ubicación simulada (dato de prueba).
 * Lo usan los efectos externos (Tiendanube, WhatsApp, email) para no disparar
 * aunque la simulación ya esté apagada: la marca queda en el registro, no en el env.
 */
export async function fueEntregaSimulada(envioId: string): Promise<boolean> {
  const row = await prisma.auditLog.findFirst({
    where: {
      accion: AUDIT_ENTREGA_UBICACION_SIMULADA,
      entidad: "Envio",
      entidadId: envioId,
    },
    select: { id: true },
  });
  return row != null;
}
