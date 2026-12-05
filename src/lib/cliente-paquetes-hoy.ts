import { prisma } from "@/lib/prisma";
import { todayRange } from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio, EstadoRuta } from "@/generated/prisma/client";
import {
  ESTADO_RUTAS_ORDEN,
  estadoRutasChofer,
  type EstadoRutasChofer,
} from "@/lib/cliente-rutas-estado";

export type ClientePaqueteHoy = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
};

export type ClienteChoferPaquetesHoy = {
  choferId: string;
  nombre: string;
  telefono: string;
  enCurso: boolean;
  estadoRutas: EstadoRutasChofer;
  total: number;
  entregados: number;
  fallidos: number;
  enCamino: number;
  pendientes: number;
  progress: number;
  rutas: { id: string; estado: EstadoRuta }[];
  paquetes: ClientePaqueteHoy[];
};

/** Choferes con paquetes del cliente en rutas de hoy. */
export async function getClientePaquetesHoy(
  clienteId: string,
): Promise<{
  choferes: ClienteChoferPaquetesHoy[];
  sinAsignar: ClientePaqueteHoy[];
}> {
  const [enRutaHoy, sinAsignarRaw] = await Promise.all([
    prisma.envio.findMany({
      where: {
        clienteId,
        ruta: { fecha: todayRange() },
      },
      orderBy: [{ orden: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        direccion: true,
        telefono: true,
        estado: true,
        orden: true,
        ruta: {
          select: {
            id: true,
            estado: true,
            chofer: {
              select: {
                id: true,
                telefono: true,
                user: { select: { nombre: true } },
              },
            },
          },
        },
      },
    }),
    prisma.envio.findMany({
      where: {
        clienteId,
        rutaId: null,
        estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        direccion: true,
        telefono: true,
        estado: true,
        orden: true,
      },
    }),
  ]);

  const byChofer = new Map<string, ClienteChoferPaquetesHoy>();

  for (const e of enRutaHoy) {
    const ruta = e.ruta;
    if (!ruta) continue;
    const choferId = ruta.chofer.id;
    const paquete: ClientePaqueteHoy = {
      id: e.id,
      codigo: e.codigo,
      destinatario: e.destinatario,
      direccion: e.direccion,
      telefono: e.telefono,
      estado: e.estado,
      orden: e.orden,
    };

    const existing = byChofer.get(choferId);
    if (!existing) {
      byChofer.set(choferId, {
        choferId,
        nombre: ruta.chofer.user.nombre,
        telefono: ruta.chofer.telefono,
        enCurso: ruta.estado === "EN_CURSO",
        estadoRutas: estadoRutasChofer([ruta]),
        total: 1,
        entregados: e.estado === "ENTREGADO" ? 1 : 0,
        fallidos: e.estado === "FALLIDO" ? 1 : 0,
        enCamino: e.estado === "EN_CAMINO" ? 1 : 0,
        pendientes:
          e.estado === "PENDIENTE" ||
          e.estado === "ASIGNADO" ||
          e.estado === "REPROGRAMADO"
            ? 1
            : 0,
        progress: e.estado === "ENTREGADO" ? 100 : 0,
        rutas: [{ id: ruta.id, estado: ruta.estado }],
        paquetes: [paquete],
      });
      continue;
    }

    existing.paquetes.push(paquete);
    if (!existing.rutas.some((r) => r.id === ruta.id)) {
      existing.rutas.push({ id: ruta.id, estado: ruta.estado });
    }
    existing.enCurso = existing.enCurso || ruta.estado === "EN_CURSO";
    existing.estadoRutas = estadoRutasChofer(existing.rutas);
    existing.total = existing.paquetes.length;
    existing.entregados = existing.paquetes.filter(
      (p) => p.estado === "ENTREGADO",
    ).length;
    existing.fallidos = existing.paquetes.filter(
      (p) => p.estado === "FALLIDO",
    ).length;
    existing.enCamino = existing.paquetes.filter(
      (p) => p.estado === "EN_CAMINO",
    ).length;
    existing.pendientes = existing.paquetes.filter(
      (p) =>
        p.estado === "PENDIENTE" ||
        p.estado === "ASIGNADO" ||
        p.estado === "REPROGRAMADO",
    ).length;
    existing.progress = existing.total
      ? Math.round((existing.entregados / existing.total) * 100)
      : 0;
  }

  const choferes = [...byChofer.values()].sort((a, b) => {
    const orden = ESTADO_RUTAS_ORDEN[a.estadoRutas] - ESTADO_RUTAS_ORDEN[b.estadoRutas];
    if (orden !== 0) return orden;
    return a.nombre.localeCompare(b.nombre, "es");
  });

  return {
    choferes,
    sinAsignar: sinAsignarRaw.map((e) => ({
      id: e.id,
      codigo: e.codigo,
      destinatario: e.destinatario,
      direccion: e.direccion,
      telefono: e.telefono,
      estado: e.estado,
      orden: e.orden,
    })),
  };
}

export type ClienteSearchEnvio = {
  id: string;
  codigo: string;
  destinatario: string;
  telefono: string | null;
  direccion: string;
  estado: EstadoEnvio;
  createdAt: Date;
  choferNombre: string | null;
};

export async function searchClienteEnvios(
  clienteId: string,
  rawQ: string,
): Promise<ClienteSearchEnvio[]> {
  const term = rawQ.trim();
  if (term.length < 2) return [];

  const digits = term.replace(/\D/g, "");

  return prisma.envio.findMany({
    where: {
      clienteId,
      OR: [
        { destinatario: { contains: term, mode: "insensitive" } },
        { direccion: { contains: term, mode: "insensitive" } },
        { codigo: { contains: term, mode: "insensitive" } },
        { telefono: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { notasEntrega: { contains: term, mode: "insensitive" } },
        ...(digits.length >= 3
          ? [{ telefono: { contains: digits } }]
          : []),
        {
          ruta: {
            chofer: {
              user: { nombre: { contains: term, mode: "insensitive" } },
            },
          },
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      telefono: true,
      direccion: true,
      estado: true,
      createdAt: true,
      ruta: {
        select: {
          chofer: { select: { user: { select: { nombre: true } } } },
        },
      },
    },
  }).then((rows) =>
    rows.map((e) => ({
      id: e.id,
      codigo: e.codigo,
      destinatario: e.destinatario,
      telefono: e.telefono,
      direccion: e.direccion,
      estado: e.estado,
      createdAt: e.createdAt,
      choferNombre: e.ruta?.chofer.user.nombre ?? null,
    })),
  );
}
