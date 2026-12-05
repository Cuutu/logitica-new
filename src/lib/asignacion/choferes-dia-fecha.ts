import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant-where";
import { dayRangeAr } from "@/lib/timezone-ar";
import { formatChoferOptionLabel } from "@/lib/chofer-label";
import type { ChoferRutaHoy } from "@/lib/admin-choferes-dia";
import {
  choferesConRutaDia,
  resumirChoferesDia,
} from "@/lib/asignacion/choferes-dia-resumen";

/**
 * Choferes activos de la logística con sus rutas abiertas (PLANIFICADA o
 * EN_CURSO) de un día calendario AR (YYYY-MM-DD). Para Rutas → Hoy / Mañana.
 */
export async function getChoferesRutasFecha(
  logisticaId: string,
  fechaKey: string,
): Promise<ChoferRutaHoy[]> {
  const [choferes, rutas] = await Promise.all([
    prisma.chofer.findMany({
      where: { activo: true, ...choferWhereLogistica(logisticaId) },
      select: {
        id: true,
        telefono: true,
        user: { select: { nombre: true, rol: true } },
      },
      orderBy: { user: { nombre: "asc" } },
    }),
    prisma.ruta.findMany({
      where: {
        ...rutaWhereLogistica(logisticaId),
        fecha: dayRangeAr(fechaKey),
        estado: { in: ["PLANIFICADA", "EN_CURSO"] },
        finishedAt: null,
      },
      select: {
        id: true,
        choferId: true,
        estado: true,
        startedAt: true,
        chofer: {
          select: {
            telefono: true,
            user: { select: { nombre: true, rol: true } },
          },
        },
        envios: {
          orderBy: { orden: "asc" },
          select: {
            id: true,
            destinatario: true,
            direccion: true,
            telefono: true,
            estado: true,
            orden: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const conRuta = resumirChoferesDia(
    rutas.map((r) => ({
      ...r,
      chofer: {
        nombre: formatChoferOptionLabel(r.chofer.user.nombre, r.chofer.user.rol),
        telefono: r.chofer.telefono,
      },
    })),
  );

  return choferesConRutaDia(
    choferes.map((c) => ({
      id: c.id,
      nombre: formatChoferOptionLabel(c.user.nombre, c.user.rol),
      telefono: c.telefono,
    })),
    conRuta,
  );
}
