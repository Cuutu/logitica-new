import { prisma } from "@/lib/prisma";
import { choferWhereLogistica, rutaWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { isRutaIniciada } from "@/lib/rutas/iniciar";
import { formatChoferOptionLabel } from "@/lib/chofer-label";
import type { EstadoEnvio, EstadoRuta } from "@/generated/prisma/client";

export type ChoferDiaParada = {
  id: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
  rutaId: string;
};

export type ChoferDiaResumen = {
  choferId: string;
  nombre: string;
  telefono: string;
  total: number;
  entregados: number;
  fallidos: number;
  enCamino: number;
  pendientes: number;
  progress: number;
  /** Al menos una ruta EN_CURSO */
  enCurso: boolean;
  rutas: { id: string; estado: EstadoRuta }[];
  paradas: ChoferDiaParada[];
};

/** Choferes con rutas asignadas hoy, agrupados, con progreso de entrega. */
export async function getChoferesDia(
  logisticaId: string,
): Promise<ChoferDiaResumen[]> {
  const rutas = await prisma.ruta.findMany({
    where: {
      ...rutaWhereLogistica(logisticaId),
      fecha: todayRange(),
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
    },
    include: {
      chofer: {
        select: {
          id: true,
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
          rutaId: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const byChofer = new Map<string, ChoferDiaResumen>();

  for (const ruta of rutas) {
    const existing = byChofer.get(ruta.choferId);
    const paradas: ChoferDiaParada[] = ruta.envios.map((e) => ({
      id: e.id,
      destinatario: e.destinatario,
      direccion: e.direccion,
      telefono: e.telefono,
      estado: e.estado,
      orden: e.orden,
      rutaId: e.rutaId!,
    }));

    if (paradas.length === 0 && !existing) continue;

    const rutaEnCurso = isRutaIniciada(ruta, ruta.envios);

    if (!existing) {
      const total = paradas.length;
      const entregados = paradas.filter((p) => p.estado === "ENTREGADO").length;
      const fallidos = paradas.filter((p) => p.estado === "FALLIDO").length;
      const enCamino = paradas.filter((p) => p.estado === "EN_CAMINO").length;
      const pendientes = paradas.filter(
        (p) =>
          p.estado === "PENDIENTE" ||
          p.estado === "ASIGNADO" ||
          p.estado === "REPROGRAMADO",
      ).length;

      byChofer.set(ruta.choferId, {
        choferId: ruta.choferId,
        nombre: formatChoferOptionLabel(
          ruta.chofer.user.nombre,
          ruta.chofer.user.rol,
        ),
        telefono: ruta.chofer.telefono,
        total,
        entregados,
        fallidos,
        enCamino,
        pendientes,
        progress: total ? Math.round((entregados / total) * 100) : 0,
        enCurso: rutaEnCurso,
        rutas: [{ id: ruta.id, estado: ruta.estado }],
        paradas,
      });
      continue;
    }

    existing.rutas.push({ id: ruta.id, estado: ruta.estado });
    existing.paradas.push(...paradas);
    existing.enCurso = existing.enCurso || rutaEnCurso;
    existing.total = existing.paradas.length;
    existing.entregados = existing.paradas.filter(
      (p) => p.estado === "ENTREGADO",
    ).length;
    existing.fallidos = existing.paradas.filter(
      (p) => p.estado === "FALLIDO",
    ).length;
    existing.enCamino = existing.paradas.filter(
      (p) => p.estado === "EN_CAMINO",
    ).length;
    existing.pendientes = existing.paradas.filter(
      (p) =>
        p.estado === "PENDIENTE" ||
        p.estado === "ASIGNADO" ||
        p.estado === "REPROGRAMADO",
    ).length;
    existing.progress = existing.total
      ? Math.round((existing.entregados / existing.total) * 100)
      : 0;
  }

  return [...byChofer.values()]
    .filter((c) => c.total > 0)
    .sort((a, b) => {
      if (a.enCurso !== b.enCurso) return a.enCurso ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, "es");
    });
}

export type ChoferRutaHoy = ChoferDiaResumen & {
  primaryRutaId: string | null;
  sinRuta: boolean;
};

/** Todos los choferes activos con resumen de ruta de hoy (o vacío). */
export async function getChoferesRutasHoy(
  logisticaId: string,
): Promise<ChoferRutaHoy[]> {
  const [choferes, conRuta] = await Promise.all([
    prisma.chofer.findMany({
      where: { activo: true, ...choferWhereLogistica(logisticaId) },
      include: { user: { select: { nombre: true, rol: true } } },
      orderBy: { user: { nombre: "asc" } },
    }),
    getChoferesDia(logisticaId),
  ]);

  const byChoferId = new Map(conRuta.map((c) => [c.choferId, c]));

  return choferes
    .map((c) => {
      const ruta = byChoferId.get(c.id);
      if (ruta) {
        const primary =
          ruta.rutas.find((r) => r.estado === "EN_CURSO") ?? ruta.rutas[0];
        return {
          ...ruta,
          primaryRutaId: primary?.id ?? null,
          sinRuta: ruta.total === 0,
        };
      }

      return {
        choferId: c.id,
        nombre: formatChoferOptionLabel(c.user.nombre, c.user.rol),
        telefono: c.telefono,
        total: 0,
        entregados: 0,
        fallidos: 0,
        enCamino: 0,
        pendientes: 0,
        progress: 0,
        enCurso: false,
        rutas: [],
        paradas: [],
        primaryRutaId: null,
        sinRuta: true,
      };
    })
    .sort((a, b) => {
      if (a.sinRuta !== b.sinRuta) return a.sinRuta ? 1 : -1;
      if (a.enCurso !== b.enCurso) return a.enCurso ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, "es");
    });
}
