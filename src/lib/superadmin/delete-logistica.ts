import "server-only";

import { prisma } from "@/lib/prisma";
import {
  evaluateDeleteLogistica,
  canConfirmHardDelete,
  type LogisticaDependencyCounts,
} from "@/lib/superadmin/delete-logistica-policy";

export async function getLogisticaDependencyCounts(
  logisticaId: string,
): Promise<LogisticaDependencyCounts | null> {
  const logistica = await prisma.logistica.findUnique({
    where: { id: logisticaId },
    select: { id: true },
  });
  if (!logistica) return null;

  const clienteIds = (
    await prisma.cliente.findMany({
      where: { logisticaId },
      select: { id: true },
    })
  ).map((c) => c.id);

  const choferIds = (
    await prisma.chofer.findMany({
      where: { logisticaId },
      select: { id: true },
    })
  ).map((c) => c.id);

  const [
    clientes,
    choferes,
    users,
    envios,
    rutas,
    paradas,
    eventos,
    evidencias,
    integraciones,
    liquidacionesChofer,
    liquidacionesCliente,
    platformByEstado,
    zonas,
    asignacionReglas,
    invitacionesCliente,
    invitacionesChofer,
    sensitiveLogs,
  ] = await Promise.all([
    prisma.cliente.count({ where: { logisticaId } }),
    prisma.chofer.count({ where: { logisticaId } }),
    prisma.user.count({
      where: { logisticaId, rol: { not: "SUPERADMIN" } },
    }),
    clienteIds.length
      ? prisma.envio.count({ where: { clienteId: { in: clienteIds } } })
      : Promise.resolve(0),
    choferIds.length
      ? prisma.ruta.count({ where: { choferId: { in: choferIds } } })
      : Promise.resolve(0),
    choferIds.length
      ? prisma.rutaParada.count({
          where: { ruta: { choferId: { in: choferIds } } },
        })
      : Promise.resolve(0),
    clienteIds.length
      ? prisma.eventoEnvio.count({
          where: { envio: { clienteId: { in: clienteIds } } },
        })
      : Promise.resolve(0),
    prisma.deliveryEvidence.count({ where: { logisticaId } }),
    clienteIds.length
      ? prisma.integracion.count({ where: { clienteId: { in: clienteIds } } })
      : Promise.resolve(0),
    choferIds.length
      ? prisma.liquidacion.count({ where: { choferId: { in: choferIds } } })
      : Promise.resolve(0),
    clienteIds.length
      ? prisma.liquidacionCliente.count({
          where: { clienteId: { in: clienteIds } },
        })
      : Promise.resolve(0),
    prisma.liquidacionPlatform.groupBy({
      by: ["estado"],
      where: { logisticaId },
      _count: { _all: true },
    }),
    prisma.zona.count({ where: { logisticaId } }),
    prisma.asignacionRegla.count({ where: { logisticaId } }),
    prisma.clienteInvitacion.count({ where: { logisticaId } }),
    prisma.choferInvitacion.count({ where: { logisticaId } }),
    prisma.sensitiveDataAccessLog.count({ where: { logisticaId } }),
  ]);

  const platformMap = Object.fromEntries(
    platformByEstado.map((r) => [r.estado, r._count._all]),
  ) as Record<string, number>;

  const liquidacionesPlatformBorrador = platformMap.BORRADOR ?? 0;
  const liquidacionesPlatformEmitidas = platformMap.EMITIDA ?? 0;
  const liquidacionesPlatformPagadas = platformMap.PAGADA ?? 0;
  const liquidacionesPlatformAnuladas = platformMap.ANULADA ?? 0;

  return {
    clientes,
    choferes,
    users,
    envios,
    rutas,
    paradas,
    eventos,
    evidencias,
    integraciones,
    liquidacionesChofer,
    liquidacionesCliente,
    liquidacionesPlatform:
      liquidacionesPlatformBorrador +
      liquidacionesPlatformEmitidas +
      liquidacionesPlatformPagadas +
      liquidacionesPlatformAnuladas,
    liquidacionesPlatformBorrador,
    liquidacionesPlatformEmitidas,
    liquidacionesPlatformPagadas,
    liquidacionesPlatformAnuladas,
    zonas,
    asignacionReglas,
    invitaciones: invitacionesCliente + invitacionesChofer,
    sensitiveLogs,
  };
}

export async function deleteLogisticaPermanente(input: {
  logisticaId: string;
  typedName: string;
  acceptedIrreversible: boolean;
  actorUserId: string;
}): Promise<{ success: true } | { error: string; code?: string }> {
  const logistica = await prisma.logistica.findUnique({
    where: { id: input.logisticaId },
    select: { id: true, nombre: true, slug: true },
  });
  if (!logistica) return { error: "Logística no encontrada", code: "NOT_FOUND" };

  if (
    !canConfirmHardDelete({
      logisticaNombre: logistica.nombre,
      typedName: input.typedName,
      acceptedIrreversible: input.acceptedIrreversible,
    })
  ) {
    return {
      error: "Confirmación incompleta: nombre y checkbox requeridos",
      code: "CONFIRM",
    };
  }

  const counts = await getLogisticaDependencyCounts(logistica.id);
  const decision = evaluateDeleteLogistica(counts);
  if (!decision.allowed) {
    return { error: decision.message, code: decision.reason };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Re-check dentro de la transacción
      const protectedCount = await tx.liquidacionPlatform.count({
        where: {
          logisticaId: logistica.id,
          estado: { in: ["EMITIDA", "PAGADA", "BORRADOR"] },
        },
      });
      if (protectedCount > 0) {
        throw new DeleteBlockedError(
          "Liquidaciones de plataforma vigentes bloquean la eliminación",
        );
      }

      await tx.auditLog.create({
        data: {
          userId: input.actorUserId,
          logisticaId: logistica.id,
          accion: "ELIMINAR_LOGISTICA",
          entidad: "Logistica",
          entidadId: logistica.id,
          detalle: `${logistica.nombre} (${logistica.slug})`,
        },
      });

      const clientes = await tx.cliente.findMany({
        where: { logisticaId: logistica.id },
        select: { id: true },
      });
      const clienteIds = clientes.map((c) => c.id);
      const choferes = await tx.chofer.findMany({
        where: { logisticaId: logistica.id },
        select: { id: true, userId: true },
      });
      const choferIds = choferes.map((c) => c.id);

      // 1) Liquidaciones platform anuladas (Restrict en Logistica)
      await tx.liquidacionPlatform.deleteMany({
        where: { logisticaId: logistica.id, estado: "ANULADA" },
      });

      // 2) Evidencias y logs sensibles (Restrict sobre eventos/paradas)
      await tx.sensitiveDataAccessLog.deleteMany({
        where: { logisticaId: logistica.id },
      });
      await tx.deliveryEvidence.deleteMany({
        where: { logisticaId: logistica.id },
      });

      // 3) Liquidaciones cliente / chofer
      if (clienteIds.length) {
        await tx.liquidacionCliente.deleteMany({
          where: { clienteId: { in: clienteIds } },
        });
      }
      if (choferIds.length) {
        await tx.liquidacion.deleteMany({
          where: { choferId: { in: choferIds } },
        });
      }

      // 4) Rutas (Restrict desde Chofer)
      if (choferIds.length) {
        const rutas = await tx.ruta.findMany({
          where: { choferId: { in: choferIds } },
          select: { id: true },
        });
        const rutaIds = rutas.map((r) => r.id);
        if (rutaIds.length) {
          await tx.envio.updateMany({
            where: { rutaId: { in: rutaIds } },
            data: { rutaId: null },
          });
          await tx.ruta.deleteMany({ where: { id: { in: rutaIds } } });
        }
      }

      // 5) Envíos (Restrict desde Cliente)
      if (clienteIds.length) {
        await tx.envio.deleteMany({ where: { clienteId: { in: clienteIds } } });
      }

      // 6) Choferes (cascade User del chofer)
      if (choferIds.length) {
        await tx.chofer.deleteMany({ where: { id: { in: choferIds } } });
      }

      // 7) Clientes
      if (clienteIds.length) {
        await tx.cliente.deleteMany({ where: { id: { in: clienteIds } } });
      }

      // 8) Usuarios restantes de la logística (ADMIN/SUPERVISOR/CLIENTE). Nunca SUPERADMIN.
      await tx.user.deleteMany({
        where: {
          logisticaId: logistica.id,
          rol: { not: "SUPERADMIN" },
        },
      });

      // 9) Logistica (cascade zonas, reglas, invitaciones, …)
      await tx.logistica.delete({ where: { id: logistica.id } });
    });

    return { success: true };
  } catch (err) {
    if (err instanceof DeleteBlockedError) {
      return { error: err.message, code: "BLOCKED" };
    }
    throw err;
  }
}

class DeleteBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeleteBlockedError";
  }
}
