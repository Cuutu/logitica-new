import { prisma } from "@/lib/prisma";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { isEnvioAbierto } from "@/lib/rutas/pendientes";
import { rutaWhereLogistica } from "@/lib/tenant";

function fechaHoyMediodia() {
  const fecha = new Date();
  fecha.setHours(12, 0, 0, 0);
  return fecha;
}

export async function resolverRutaAtrasada(rutaId: string, logisticaId: string) {
  const rutaScope = rutaWhereLogistica(logisticaId);
  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaScope },
    include: {
      envios: { orderBy: { orden: "asc" } },
    },
  });

  if (!ruta) return { error: "Ruta no encontrada" as const };

  const abiertos = ruta.envios.filter((e) => isEnvioAbierto(e.estado));
  let destinoId: string | null = null;
  let movidos = 0;

  if (abiertos.length > 0) {
    const rutaHoy = await prisma.ruta.findFirst({
      where: {
        ...rutaScope,
        choferId: ruta.choferId,
        estado: "EN_CURSO",
        fecha: todayRange(),
      },
      include: {
        envios: { select: { orden: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    if (rutaHoy) {
      destinoId = rutaHoy.id;
      const maxOrden = rutaHoy.envios.reduce(
        (max, e) => Math.max(max, e.orden ?? 0),
        0,
      );
      await Promise.all(
        abiertos.map((envio, index) =>
          prisma.envio.update({
            where: { id: envio.id },
            data: {
              rutaId: rutaHoy.id,
              orden: maxOrden + index + 1,
              estado: "ASIGNADO",
            },
          }),
        ),
      );
      movidos = abiertos.length;
    } else {
      const nueva = await prisma.ruta.create({
        data: {
          choferId: ruta.choferId,
          fecha: fechaHoyMediodia(),
        },
      });
      destinoId = nueva.id;
      await Promise.all(
        abiertos.map((envio, index) =>
          prisma.envio.update({
            where: { id: envio.id },
            data: {
              rutaId: nueva.id,
              orden: index + 1,
              estado: "ASIGNADO",
            },
          }),
        ),
      );
      movidos = abiertos.length;
    }
  }

  if (ruta.estado === "EN_CURSO") {
    await prisma.ruta.update({
      where: { id: rutaId },
      data: { estado: "FINALIZADA" },
    });
  }

  return {
    success: true as const,
    movidos,
    destinoId,
    finalizada: ruta.estado === "EN_CURSO",
  };
}
