import type { Prisma } from "@/generated/prisma/client";
import { rutaWhereLogistica } from "@/lib/tenant-where";
import { dateKeyAr, dayRangeAr } from "@/lib/timezone-ar";
import { noonDateKeyAr } from "@/lib/asignacion/reprogramar";

type Tx = Prisma.TransactionClient;

/**
 * Ruta abierta del chofer para un día calendario AR (YYYY-MM-DD, default hoy).
 * Reutiliza la EN_CURSO del día; si no, la PLANIFICADA; si no, crea una
 * PLANIFICADA con fecha = mediodía AR de ese día.
 */
export async function ensureChoferRuta(
  tx: Tx,
  input: { choferId: string; logisticaId: string; fecha?: string },
) {
  const fechaKey = input.fecha ?? dateKeyAr();

  const rutaInclude = {
    envios: { select: { orden: true, estado: true } },
  } as const;

  const baseWhere = {
    choferId: input.choferId,
    finishedAt: null,
    fecha: dayRangeAr(fechaKey),
    ...rutaWhereLogistica(input.logisticaId),
  };

  let ruta =
    (await tx.ruta.findFirst({
      where: { ...baseWhere, estado: "EN_CURSO" },
      include: rutaInclude,
      orderBy: { createdAt: "asc" },
    })) ??
    (await tx.ruta.findFirst({
      where: { ...baseWhere, estado: "PLANIFICADA" },
      include: rutaInclude,
      orderBy: { createdAt: "asc" },
    }));

  if (!ruta) {
    ruta = await tx.ruta.create({
      data: {
        choferId: input.choferId,
        fecha: noonDateKeyAr(fechaKey),
        estado: "PLANIFICADA",
      },
      include: rutaInclude,
    });
  }

  const maxOrden = ruta.envios.reduce(
    (max, e) => Math.max(max, e.orden ?? 0),
    0,
  );

  const iniciada =
    ruta.startedAt != null ||
    ruta.envios.some(
      (e) =>
        e.estado === "EN_CAMINO" ||
        e.estado === "ENTREGADO" ||
        e.estado === "FALLIDO",
    );

  return { rutaId: ruta.id, maxOrden, iniciada, fechaKey };
}
