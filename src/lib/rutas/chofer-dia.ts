import { prisma } from "@/lib/prisma";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  addDaysToDateKey,
  dateKeyAr,
  dayRangeAr,
  todayRangeAr,
} from "@/lib/timezone-ar";
import {
  compararPrioridadParadas,
  elegirParadaActiva,
  etiquetaPedidoParada,
  etiquetaTiendaParada,
  isParadaCerrada,
  numerarParadas,
  ordenarParadas,
  resumirJornada,
  type JornadaResumen,
} from "@/lib/envio/paradas-chofer";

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
  /**
   * Número fijo de la parada en la jornada: posición original en la ruta
   * (rutas por creación, luego `orden`). No cambia con los estados.
   */
  ordenDisplay: number;
  tipoOrigen: "CLIENTE" | "PARTICULAR";
  pagador: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio: number | null;
  medioPagoPrevisto: string | null;
  estadoCobro: string | null;
  entregadoSinCobrarMotivo: string | null;
  // Opcionales: pueden faltar en datos cacheados por versiones anteriores.
  localidad?: string | null;
  lat?: number | null;
  lng?: number | null;
  /** Tienda (cliente) o remitente particular. */
  clienteNombre?: string | null;
  /** Número de pedido visible de la plataforma (ej. "#42"). */
  numeroPedido?: string | null;
  /** "Reintentar más tarde" de hoy (null si no está postergada). */
  postergadoAt?: Date | null;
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

/**
 * Orden lógico de paradas unificadas (exportado para tests y seguimiento).
 * En camino → asignadas → postergadas (por postergadoAt) → cerradas; a igual
 * prioridad, por ruta (creación) y `orden`.
 */
export function sortParadasMerged<
  T extends {
    estado: EstadoEnvio;
    orden: number | null;
    rutaCreatedAt: number;
    rutaIndex: number;
    postergadoAt?: Date | string | null;
  },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const prioridad = compararPrioridadParadas(a, b);
    if (prioridad !== 0) return prioridad;
    if (a.rutaCreatedAt !== b.rutaCreatedAt) return a.rutaCreatedAt - b.rutaCreatedAt;
    return (a.orden ?? 999) - (b.orden ?? 999);
  });
}

const ENVIO_DIA_SELECT = {
  id: true,
  destinatario: true,
  direccion: true,
  localidad: true,
  lat: true,
  lng: true,
  telefono: true,
  estado: true,
  orden: true,
  notasEntrega: true,
  ventanaDesde: true,
  ventanaHasta: true,
  tipoOrigen: true,
  pagador: true,
  precioServicio: true,
  medioPagoPrevisto: true,
  estadoCobro: true,
  entregadoSinCobrarMotivo: true,
  postergadoAt: true,
  externalOrderNumber: true,
  externalId: true,
  remitenteNombre: true,
  cliente: { select: { nombre: true } },
} as const;

type EnvioDiaRow = {
  id: string;
  destinatario: string;
  direccion: string;
  localidad: string | null;
  lat: number | null;
  lng: number | null;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
  notasEntrega: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  tipoOrigen: "CLIENTE" | "PARTICULAR";
  pagador: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio: { toString(): string } | number | null;
  medioPagoPrevisto: string | null;
  estadoCobro: string | null;
  entregadoSinCobrarMotivo: string | null;
  postergadoAt: Date | null;
  externalOrderNumber: string | null;
  externalId: string | null;
  remitenteNombre: string | null;
  cliente: { nombre: string } | null;
};

/**
 * Arma las paradas del día: número fijo por posición original y orden de trabajo.
 * `postergadoDesde`: una postergación anterior (ej. de ayer) no cuenta.
 */
export function buildParadasDia(
  rutas: ReadonlyArray<{ id: string; createdAt: Date; envios: readonly EnvioDiaRow[] }>,
  opts: { postergadoDesde?: Date } = {},
): ParadaDia[] {
  const numeradas = numerarParadas(rutas).map(({ envio: e, ruta, numero }) => {
    const postergadoAt =
      e.postergadoAt &&
      (!opts.postergadoDesde || e.postergadoAt >= opts.postergadoDesde)
        ? e.postergadoAt
        : null;
    const parada: ParadaDia = {
      id: e.id,
      destinatario: e.destinatario,
      direccion: e.direccion,
      telefono: e.telefono,
      estado: e.estado,
      orden: e.orden,
      notasEntrega: e.notasEntrega,
      ventanaDesde: e.ventanaDesde,
      ventanaHasta: e.ventanaHasta,
      rutaId: ruta.id,
      ordenDisplay: numero,
      tipoOrigen: e.tipoOrigen,
      pagador: e.pagador,
      precioServicio:
        e.precioServicio == null ? null : Number(e.precioServicio.toString()),
      medioPagoPrevisto: e.medioPagoPrevisto,
      estadoCobro: e.estadoCobro,
      entregadoSinCobrarMotivo: e.entregadoSinCobrarMotivo,
      localidad: e.localidad,
      lat: e.lat,
      lng: e.lng,
      clienteNombre: etiquetaTiendaParada({
        tipoOrigen: e.tipoOrigen,
        remitenteNombre: e.remitenteNombre,
        clienteNombre: e.cliente?.nombre,
      }),
      numeroPedido: etiquetaPedidoParada(e),
      postergadoAt,
    };
    return parada;
  });

  return ordenarParadas(numeradas, (p) => p.ordenDisplay);
}

export async function getChoferDiaView(choferId: string): Promise<ChoferDiaView | null> {
  const hoy = todayRange();
  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
      fecha: hoy,
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      createdAt: true,
      startedAt: true,
      envios: {
        orderBy: [{ orden: "asc" }, { id: "asc" }],
        select: ENVIO_DIA_SELECT,
      },
    },
  });

  if (rutas.length === 0) return null;

  const envios = buildParadasDia(rutas, { postergadoDesde: hoy.gte });
  const completadas = envios.filter((e) => isParadaCerrada(e.estado)).length;

  const rutaIniciada =
    envios.some((e) => e.estado === "EN_CAMINO" || isParadaCerrada(e.estado)) ||
    rutas.some((r) => r.startedAt != null);

  const puedeIniciar = envios.some((e) => e.estado === "ASIGNADO");

  const paradaActiva = elegirParadaActiva(envios);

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

export type ChoferJornadaTerminada = JornadaResumen;

/**
 * Resumen de "Jornada terminada": el chofer tuvo rutas hoy y están todas finalizadas.
 * `null` si no tuvo rutas hoy o si alguna sigue abierta.
 * aRendir = cobros del día que retuvo el chofer (tenedor CHOFER) aún no liquidados.
 */
export async function getChoferJornadaTerminada(
  choferId: string,
): Promise<ChoferJornadaTerminada | null> {
  const hoy = todayRange();
  const rutas = await prisma.ruta.findMany({
    where: { choferId, fecha: hoy },
    select: {
      estado: true,
      finishedAt: true,
      envios: { select: { estado: true } },
    },
  });

  if (rutas.length === 0) return null;
  const algunaAbierta = rutas.some(
    (r) => r.estado !== "FINALIZADA" && r.finishedAt == null,
  );
  if (algunaAbierta) return null;

  const cobros = await prisma.envioCobro.findMany({
    where: {
      choferId,
      accion: "COBRAR",
      estadoNuevo: "COBRADO",
      tenedorFondos: "CHOFER",
      liquidacionId: null,
      cobradoAt: hoy,
      envio: { estadoCobro: "COBRADO" },
    },
    select: { importe: true, medioPago: true },
  });

  return resumirJornada(rutas, cobros);
}

export type ChoferAvisoManana = { rutas: number; paradas: number };

/**
 * Rutas que el admin ya armó para mañana (día calendario AR). El chofer no las
 * ve como paradas: solo un aviso con la cantidad. `null` si no hay paradas.
 */
export async function getChoferAvisoManana(
  choferId: string,
  now = new Date(),
): Promise<ChoferAvisoManana | null> {
  const manana = dayRangeAr(addDaysToDateKey(dateKeyAr(now), 1));
  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      fecha: manana,
      estado: { not: "FINALIZADA" },
      finishedAt: null,
    },
    select: { _count: { select: { envios: true } } },
  });
  const paradas = rutas.reduce((acc, r) => acc + r._count.envios, 0);
  if (paradas === 0) return null;
  return { rutas: rutas.length, paradas };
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
