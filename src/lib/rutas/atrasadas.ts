import { prisma } from "@/lib/prisma";
import { isEnvioAbierto, ESTADOS_ABIERTOS } from "@/lib/rutas/pendientes";
import { rutaWhereLogistica } from "@/lib/tenant";

export type RutaAtrasada = {
  id: string;
  choferNombre: string;
  fecha: Date;
  estado: "EN_CURSO" | "FINALIZADA";
  paradasPendientes: number;
  paradasTotal: number;
  motivo: string;
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getRutasAtrasadas(
  logisticaId: string,
  limit = 10,
): Promise<RutaAtrasada[]> {
  const hoy = startOfToday();
  const rutaScope = rutaWhereLogistica(logisticaId);

  const rutas = await prisma.ruta.findMany({
    where: {
      ...rutaScope,
      OR: [
        { estado: "EN_CURSO", fecha: { lt: hoy } },
        {
          estado: "EN_CURSO",
          envios: {
            some: {
              estado: { in: [...ESTADOS_ABIERTOS] },
              ventanaHasta: { lt: new Date() },
            },
          },
        },
        {
          estado: "FINALIZADA",
          fecha: { lt: hoy },
          envios: {
            some: {
              estado: { in: [...ESTADOS_ABIERTOS] },
            },
          },
        },
      ],
    },
    include: {
      chofer: { include: { user: { select: { nombre: true } } } },
      envios: { select: { estado: true, ventanaHasta: true } },
    },
    orderBy: { fecha: "asc" },
    take: limit * 2,
  });

  const now = new Date();
  const out: RutaAtrasada[] = [];

  for (const ruta of rutas) {
    const pendientes = ruta.envios.filter((e) => isEnvioAbierto(e.estado));
    // Sin paradas abiertas no hay nada que resolver (ruta vacía o ya cerrada de facto).
    if (pendientes.length === 0) continue;

    const slaVencido = pendientes.some(
      (e) => e.ventanaHasta && e.ventanaHasta < now,
    );
    const fechaPasada = ruta.fecha < hoy;

    let motivo = "Paradas sin cerrar";
    if (fechaPasada && ruta.estado === "EN_CURSO") {
      motivo = "Ruta de día anterior sin finalizar";
    } else if (slaVencido) {
      motivo = "Envíos fuera de ventana horaria";
    } else if (fechaPasada) {
      motivo = "Ruta finalizada con paradas pendientes";
    }

    out.push({
      id: ruta.id,
      choferNombre: ruta.chofer.user.nombre,
      fecha: ruta.fecha,
      estado: ruta.estado as RutaAtrasada["estado"],
      paradasPendientes: pendientes.length,
      paradasTotal: ruta.envios.length,
      motivo,
    });

    if (out.length >= limit) break;
  }

  return out;
}

export async function countRutasAtrasadas(logisticaId: string) {
  const rutas = await getRutasAtrasadas(logisticaId, 100);
  return rutas.length;
}
