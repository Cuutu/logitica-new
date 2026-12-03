import { prisma } from "@/lib/prisma";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { todayRangeAr } from "@/lib/timezone-ar";

/** Rango de “hoy” en horario Argentina (America/Argentina/Buenos_Aires). */
export function todayRange() {
  return todayRangeAr();
}

export type ParadaDia = {
  id: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
  notasEntrega: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  rutaId: string;
  ordenDisplay: number;
  tipoOrigen: "CLIENTE" | "PARTICULAR";
  pagador: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio: number | null;
  medioPagoPrevisto: string | null;
  estadoCobro: string | null;
  entregadoSinCobrarMotivo: string | null;
};

export type ChoferDiaView = {
  rutas: { id: string; createdAt: Date }[];
  envios: ParadaDia[];
  primaryRutaId: string;
  rutaCount: number;
  rutaIniciada: boolean;
  puedeIniciar: boolean;
  completadas: number;
  paradaActiva: ParadaDia | undefined;
  progress: number;
};

const TERMINADO: EstadoEnvio[] = ["ENTREGADO", "FALLIDO", "CANCELADO"];

function estadoRank(estado: EstadoEnvio) {
  if (estado === "EN_CAMINO") return 0;
  if (estado === "ASIGNADO") return 1;
  if (TERMINADO.includes(estado)) return 2;
  return 3;
}

/** Orden lógico de paradas unificadas (exportado para tests). */
export function sortParadasMerged<
  T extends {
    estado: EstadoEnvio;
    orden: number | null;
    rutaCreatedAt: number;
    rutaIndex: number;
  },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const rank = estadoRank(a.estado) - estadoRank(b.estado);
    if (rank !== 0) return rank;
    if (a.rutaCreatedAt !== b.rutaCreatedAt) return a.rutaCreatedAt - b.rutaCreatedAt;
    return (a.orden ?? 999) - (b.orden ?? 999);
  });
}

function mergeParadas(
  rutas: Array<{
    id: string;
    createdAt: Date;
    envios: Array<{
      id: string;
      destinatario: string;
      direccion: string;
      telefono: string | null;
      estado: EstadoEnvio;
      orden: number | null;
      notasEntrega: string | null;
      ventanaDesde: Date | null;
      ventanaHasta: Date | null;
      tipoOrigen: "CLIENTE" | "PARTICULAR";
      pagador: "REMITENTE" | "DESTINATARIO" | null;
      precioServicio: { toNumber?: () => number } | number | null;
      medioPagoPrevisto: string | null;
      estadoCobro: string | null;
      entregadoSinCobrarMotivo: string | null;
    }>;
  }>,
): ParadaDia[] {
  const merged = rutas.flatMap((ruta, rutaIndex) =>
    ruta.envios.map((envio) => ({
      ...envio,
      rutaId: ruta.id,
      rutaIndex,
      rutaCreatedAt: ruta.createdAt.getTime(),
    })),
  );

  const sorted = sortParadasMerged(merged);

  return sorted.map((e, i) => ({
    id: e.id,
    destinatario: e.destinatario,
    direccion: e.direccion,
    telefono: e.telefono,
    estado: e.estado,
    orden: e.orden,
    notasEntrega: e.notasEntrega,
    ventanaDesde: e.ventanaDesde,
    ventanaHasta: e.ventanaHasta,
    rutaId: e.rutaId,
    ordenDisplay: i + 1,
    tipoOrigen: e.tipoOrigen,
    pagador: e.pagador,
    precioServicio:
      e.precioServicio == null
        ? null
        : typeof e.precioServicio === "number"
          ? e.precioServicio
          : Number(e.precioServicio),
    medioPagoPrevisto: e.medioPagoPrevisto,
    estadoCobro: e.estadoCobro,
    entregadoSinCobrarMotivo: e.entregadoSinCobrarMotivo,
  }));
}

export async function getChoferDiaView(choferId: string): Promise<ChoferDiaView | null> {
  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
      fecha: todayRange(),
    },
    orderBy: { createdAt: "asc" },
    include: {
      envios: { orderBy: { orden: "asc" } },
    },
  });

  if (rutas.length === 0) return null;

  const envios = mergeParadas(rutas);
  const completadas = envios.filter((e) => TERMINADO.includes(e.estado)).length;

  const rutaIniciada = envios.some(
    (e) =>
      e.estado === "EN_CAMINO" || TERMINADO.includes(e.estado),
  ) || rutas.some((r) => r.startedAt != null);

  const puedeIniciar = envios.some((e) => e.estado === "ASIGNADO");

  const paradaActiva = envios.find((e) => !TERMINADO.includes(e.estado));

  const progress = envios.length
    ? Math.round((completadas / envios.length) * 100)
    : 0;

  return {
    rutas: rutas.map((r) => ({ id: r.id, createdAt: r.createdAt })),
    envios,
    primaryRutaId: rutas[0]!.id,
    rutaCount: rutas.length,
    rutaIniciada,
    puedeIniciar,
    completadas,
    paradaActiva,
    progress,
  };
}

export async function getChoferUbicacionHabilitada(
  choferId: string,
): Promise<boolean> {
  const chofer = await prisma.chofer.findUnique({
    where: { id: choferId },
    select: { ubicacionHabilitada: true },
  });
  return chofer?.ubicacionHabilitada ?? true;
}

export async function getChoferRutaIdsHoy(choferId: string): Promise<string[]> {
  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
      fecha: todayRange(),
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return rutas.map((r) => r.id);
}
