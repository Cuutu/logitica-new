import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { buildSeguimientoMapa } from "@/lib/seguimiento-mapa";
import { posicionEnCola, type ParadaCola } from "@/lib/seguimiento-cola";
import {
  esEstadoFinalSeguimiento,
  eventosPublicos,
  motivoFallidoPublico,
  ultimaActualizacion,
} from "@/lib/seguimiento-publico";
import { buildTiendaPublica } from "@/lib/seguimiento-tienda";
import { formatVentana } from "@/lib/email/templates/utils";
import { startOfTodayAr, todayRangeAr } from "@/lib/timezone-ar";
import type { SeguimientoLiveData } from "@/lib/seguimiento-types";

/**
 * Solo lo necesario para el seguimiento público. Cualquier campo nuevo acá
 * puede terminar en la respuesta de /api/seguimiento: no agregar datos internos.
 */
const SEGUIMIENTO_SELECT = {
  id: true,
  codigo: true,
  destinatario: true,
  direccion: true,
  estado: true,
  lat: true,
  lng: true,
  rutaId: true,
  ventanaDesde: true,
  ventanaHasta: true,
  tipoOrigen: true,
  createdAt: true,
  updatedAt: true,
  cliente: {
    select: {
      nombre: true,
      logoUrl: true,
      telefono: true,
      email: true,
      systemKey: true,
      seguimientoMostrarWhatsapp: true,
      seguimientoMostrarTelefono: true,
      seguimientoMostrarEmail: true,
    },
  },
  eventos: {
    orderBy: { createdAt: "asc" },
    select: { id: true, estado: true, nota: true, createdAt: true },
  },
  ruta: {
    select: {
      estado: true,
      choferId: true,
      chofer: {
        select: {
          ultimaLat: true,
          ultimaLng: true,
          ultimaUbicAt: true,
          ubicacionHabilitada: true,
          user: { select: { nombre: true } },
        },
      },
    },
  },
} satisfies Prisma.EnvioSelect;

export type EnvioSeguimiento = Prisma.EnvioGetPayload<{
  select: typeof SEGUIMIENTO_SELECT;
}>;

export function loadEnvioSeguimiento(codigo: string) {
  return prisma.envio.findUnique({
    where: { codigo },
    select: SEGUIMIENTO_SELECT,
  });
}

/**
 * Cola del chofer como la ve él: todas sus rutas activas de hoy (más la del
 * envío, por si es de otro día), con las postergadas al final.
 */
async function loadColaChofer(
  choferId: string,
  rutaId: string,
): Promise<ParadaCola[]> {
  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      finishedAt: null,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      OR: [{ id: rutaId }, { fecha: todayRangeAr() }],
    },
    select: {
      createdAt: true,
      envios: {
        select: { id: true, estado: true, orden: true, postergadoAt: true },
      },
    },
  });
  // Igual que la lista del chofer: una postergación de un día anterior no cuenta.
  const inicioHoy = startOfTodayAr();
  return rutas.flatMap((r) =>
    r.envios.map((e) => ({
      ...e,
      postergadoAt:
        e.postergadoAt && e.postergadoAt >= inicioHoy ? e.postergadoAt : null,
      rutaCreatedAt: r.createdAt,
    })),
  );
}

export async function buildSeguimientoLiveData(
  envio: EnvioSeguimiento,
): Promise<SeguimientoLiveData> {
  const enVivo = !esEstadoFinalSeguimiento(envio.estado);
  let cola: SeguimientoLiveData["cola"] = null;

  if (enVivo && envio.rutaId && envio.ruta) {
    const paradas = await loadColaChofer(envio.ruta.choferId, envio.rutaId);
    cola = posicionEnCola(envio.id, paradas);
  }

  const mapa = buildSeguimientoMapa({
    estado: envio.estado,
    destinatario: envio.destinatario,
    direccion: envio.direccion,
    lat: envio.lat,
    lng: envio.lng,
    // GPS del chofer solo si este envío es el próximo a entregar
    esProximaParada: cola?.enviosAntes === 0,
    ruta: envio.ruta
      ? {
          estado: envio.ruta.estado,
          chofer: {
            user: envio.ruta.chofer.user,
            ubicacionHabilitada: envio.ruta.chofer.ubicacionHabilitada,
            ultimaLat: envio.ruta.chofer.ultimaLat,
            ultimaLng: envio.ruta.chofer.ultimaLng,
            ultimaUbicAt: envio.ruta.chofer.ultimaUbicAt,
          },
        }
      : null,
  });

  const eventos = eventosPublicos(envio.eventos, envio.createdAt);
  const ultimoFallido = [...envio.eventos]
    .reverse()
    .find((ev) => ev.estado === "FALLIDO");

  const updatedAt = ultimaActualizacion(
    [
      envio.eventos[envio.eventos.length - 1]?.createdAt,
      mapa?.chofer ? new Date(mapa.chofer.updatedAt) : null,
    ],
    envio.updatedAt,
  );

  return {
    updatedAt: updatedAt.toISOString(),
    codigo: envio.codigo,
    destinatario: envio.destinatario,
    direccion: envio.direccion,
    estado: envio.estado,
    enVivo,
    eventos,
    mapa,
    cola,
    tienda: buildTiendaPublica(envio.cliente, envio.tipoOrigen),
    // En estados finales la ventana ya no es una estimación útil.
    entregaEstimada: enVivo
      ? formatVentana(envio.ventanaDesde, envio.ventanaHasta)
      : null,
    motivoFallido:
      envio.estado === "FALLIDO" ? motivoFallidoPublico(ultimoFallido?.nota) : null,
  };
}
