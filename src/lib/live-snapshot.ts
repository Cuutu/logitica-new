import { prisma } from "@/lib/prisma";
import type { EstadoEnvio } from "@/generated/prisma/client";
import type { LiveSnapshot } from "@/lib/live-types";
import {
  choferWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";

function dayRange() {
  const d = new Date().toISOString().slice(0, 10);
  return {
    gte: new Date(`${d}T00:00:00`),
    lt: new Date(`${d}T23:59:59.999`),
  };
}

export async function buildLiveSnapshot(
  logisticaId: string,
): Promise<LiveSnapshot> {
  const today = dayRange();
  const envioScope = envioWhereLogistica(logisticaId);
  const rutaScope = rutaWhereLogistica(logisticaId);
  const choferScope = choferWhereLogistica(logisticaId);

  const [groups, rutas, eventos, enviosMapa, choferesActivos] = await Promise.all([
    prisma.envio.groupBy({
      by: ["estado"],
      where: envioScope,
      _count: { _all: true },
    }),
    prisma.ruta.findMany({
      where: { estado: "EN_CURSO", fecha: today, ...rutaScope },
      include: {
        chofer: { include: { user: { select: { nombre: true } } } },
        envios: { select: { estado: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.eventoEnvio.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      where: { envio: envioScope },
      include: {
        envio: { select: { id: true, codigo: true, destinatario: true } },
      },
    }),
    prisma.envio.findMany({
      where: {
        ...envioScope,
        estado: { in: ["EN_CAMINO", "ASIGNADO"] },
        lat: { not: null },
        lng: { not: null },
        OR: [{ createdAt: today }, { ruta: { fecha: today } }],
      },
      select: {
        id: true,
        lat: true,
        lng: true,
        destinatario: true,
        estado: true,
        orden: true,
      },
      take: 80,
    }),
    prisma.chofer.findMany({
      where: {
        ...choferScope,
        activo: true,
        ubicacionHabilitada: true,
        ultimaLat: { not: null },
        ultimaLng: { not: null },
        ultimaUbicAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        rutas: {
          some: {
            estado: "EN_CURSO",
            fecha: today,
          },
        },
      },
      select: {
        id: true,
        ultimaLat: true,
        ultimaLng: true,
        ultimaUbicAt: true,
        user: { select: { nombre: true } },
        rutas: {
          where: { estado: "EN_CURSO", fecha: today },
          select: { id: true },
          take: 1,
        },
      },
    }),
  ]);

  const counts = {
    PENDIENTE: 0,
    ASIGNADO: 0,
    EN_CAMINO: 0,
    ENTREGADO: 0,
    FALLIDO: 0,
    REPROGRAMADO: 0,
  } satisfies Record<EstadoEnvio, number>;

  for (const g of groups) {
    counts[g.estado] = g._count._all;
  }

  return {
    updatedAt: new Date().toISOString(),
    counts,
    rutasActivas: rutas.map((r) => {
      const total = r.envios.length;
      const entregados = r.envios.filter((e) => e.estado === "ENTREGADO").length;
      const enCamino = r.envios.filter((e) => e.estado === "EN_CAMINO").length;
      return {
        id: r.id,
        chofer: r.chofer.user.nombre,
        total,
        entregados,
        enCamino,
        progress: total ? Math.round((entregados / total) * 100) : 0,
      };
    }),
    eventosRecientes: eventos.map((ev) => ({
      id: ev.id,
      envioId: ev.envio.id,
      codigo: ev.envio.codigo,
      destinatario: ev.envio.destinatario,
      estado: ev.estado,
      nota: ev.nota,
      createdAt: ev.createdAt.toISOString(),
    })),
    points: enviosMapa
      .filter((e) => e.lat != null && e.lng != null)
      .map((e) => ({
        id: e.id,
        lat: e.lat!,
        lng: e.lng!,
        label: e.destinatario,
        estado: e.estado,
        orden: e.orden ?? undefined,
        kind: "destino" as const,
      })),
    choferes: choferesActivos
      .filter((c) => c.ultimaLat != null && c.ultimaLng != null && c.rutas[0])
      .map((c) => ({
        choferId: c.id,
        rutaId: c.rutas[0]!.id,
        nombre: c.user.nombre,
        lat: c.ultimaLat!,
        lng: c.ultimaLng!,
        updatedAt: c.ultimaUbicAt!.toISOString(),
      })),
  };
}
