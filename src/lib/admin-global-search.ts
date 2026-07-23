import { prisma } from "@/lib/prisma";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import type { Prisma } from "@/generated/prisma/client";

const ENVIO_LIMIT = 40;
const ENTITY_LIMIT = 8;

export type GlobalSearchEnvio = {
  id: string;
  codigo: string;
  destinatario: string;
  telefono: string | null;
  direccion: string;
  estado: string;
  createdAt: Date;
  clienteNombre: string;
  choferNombre: string | null;
};

export type GlobalSearchCliente = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  enviosCount: number;
};

export type GlobalSearchChofer = {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
  activo: boolean;
  rutasCount: number;
};

export type GlobalSearchResult = {
  q: string;
  envios: GlobalSearchEnvio[];
  clientes: GlobalSearchCliente[];
  choferes: GlobalSearchChofer[];
};

function envioSearchWhere(
  term: string,
  digits: string,
  logisticaId: string,
): Prisma.EnvioWhereInput {
  const or: Prisma.EnvioWhereInput[] = [
    { destinatario: { contains: term, mode: "insensitive" } },
    { direccion: { contains: term, mode: "insensitive" } },
    { codigo: { contains: term, mode: "insensitive" } },
    { telefono: { contains: term, mode: "insensitive" } },
    { email: { contains: term, mode: "insensitive" } },
    { notasEntrega: { contains: term, mode: "insensitive" } },
    { externalId: { contains: term, mode: "insensitive" } },
    { cliente: { nombre: { contains: term, mode: "insensitive" } } },
    {
      ruta: {
        chofer: { user: { nombre: { contains: term, mode: "insensitive" } } },
      },
    },
    {
      ruta: {
        chofer: { telefono: { contains: term, mode: "insensitive" } },
      },
    },
  ];

  if (digits.length >= 3) {
    or.push({ telefono: { contains: digits } });
    or.push({
      ruta: { chofer: { telefono: { contains: digits } } },
    });
  }

  return {
    AND: [envioWhereLogistica(logisticaId), { OR: or }],
  };
}

/** Busca pedidos, clientes y choferes en toda la logística. */
export async function globalAdminSearch(
  logisticaId: string,
  rawQ: string,
): Promise<GlobalSearchResult> {
  const q = rawQ.trim();
  if (q.length < 2) {
    return { q, envios: [], clientes: [], choferes: [] };
  }

  const digits = q.replace(/\D/g, "");

  const [enviosRaw, clientesRaw, choferesRaw] = await Promise.all([
    prisma.envio.findMany({
      where: envioSearchWhere(q, digits, logisticaId),
      orderBy: { createdAt: "desc" },
      take: ENVIO_LIMIT,
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        telefono: true,
        direccion: true,
        estado: true,
        createdAt: true,
        cliente: { select: { nombre: true } },
        ruta: {
          select: {
            chofer: { select: { user: { select: { nombre: true } } } },
          },
        },
      },
    }),
    prisma.cliente.findMany({
      where: {
        ...clienteWhereLogistica(logisticaId),
        OR: [
          { nombre: { contains: q, mode: "insensitive" } },
          { telefono: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          ...(digits.length >= 3
            ? [{ telefono: { contains: digits } }]
            : []),
        ],
      },
      orderBy: { nombre: "asc" },
      take: ENTITY_LIMIT,
      select: {
        id: true,
        nombre: true,
        telefono: true,
        email: true,
        _count: { select: { envios: true } },
      },
    }),
    prisma.chofer.findMany({
      where: {
        ...choferWhereLogistica(logisticaId),
        OR: [
          { telefono: { contains: q, mode: "insensitive" } },
          { user: { nombre: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          ...(digits.length >= 3
            ? [{ telefono: { contains: digits } }]
            : []),
        ],
      },
      orderBy: { user: { nombre: "asc" } },
      take: ENTITY_LIMIT,
      select: {
        id: true,
        telefono: true,
        activo: true,
        user: { select: { nombre: true, email: true } },
        _count: { select: { rutas: true } },
      },
    }),
  ]);

  // Si matcheó un cliente por nombre, sumá también sus pedidos (aunque el texto no esté en el envío)
  let envios = enviosRaw;
  if (clientesRaw.length > 0) {
    const clienteIds = clientesRaw.map((c) => c.id);
    const extra = await prisma.envio.findMany({
      where: {
        ...envioWhereLogistica(logisticaId),
        clienteId: { in: clienteIds },
        id: { notIn: envios.map((e) => e.id) },
      },
      orderBy: { createdAt: "desc" },
      take: ENVIO_LIMIT,
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        telefono: true,
        direccion: true,
        estado: true,
        createdAt: true,
        cliente: { select: { nombre: true } },
        ruta: {
          select: {
            chofer: { select: { user: { select: { nombre: true } } } },
          },
        },
      },
    });
    envios = [...envios, ...extra].slice(0, ENVIO_LIMIT);
  }

  // Si matcheó chofer, traé pedidos de sus rutas
  if (choferesRaw.length > 0) {
    const choferIds = choferesRaw.map((c) => c.id);
    const extra = await prisma.envio.findMany({
      where: {
        ...envioWhereLogistica(logisticaId),
        ruta: { choferId: { in: choferIds } },
        id: { notIn: envios.map((e) => e.id) },
      },
      orderBy: { createdAt: "desc" },
      take: ENVIO_LIMIT,
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        telefono: true,
        direccion: true,
        estado: true,
        createdAt: true,
        cliente: { select: { nombre: true } },
        ruta: {
          select: {
            chofer: { select: { user: { select: { nombre: true } } } },
          },
        },
      },
    });
    envios = [...envios, ...extra].slice(0, ENVIO_LIMIT);
  }

  return {
    q,
    envios: envios.map((e) => ({
      id: e.id,
      codigo: e.codigo,
      destinatario: e.destinatario,
      telefono: e.telefono,
      direccion: e.direccion,
      estado: e.estado,
      createdAt: e.createdAt,
      clienteNombre: e.cliente.nombre,
      choferNombre: e.ruta?.chofer.user.nombre ?? null,
    })),
    clientes: clientesRaw.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      email: c.email,
      enviosCount: c._count.envios,
    })),
    choferes: choferesRaw.map((c) => ({
      id: c.id,
      nombre: c.user.nombre,
      telefono: c.telefono,
      email: c.user.email,
      activo: c.activo,
      rutasCount: c._count.rutas,
    })),
  };
}
