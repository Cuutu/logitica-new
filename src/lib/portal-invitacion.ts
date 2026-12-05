import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { publicAppUrl } from "@/lib/auth-routes";

const INVITE_TTL_DAYS = 7;
/** Los tokens generados miden 32; cualquier cosa muy larga no puede existir. */
const MAX_TOKEN_LENGTH = 128;

/**
 * Estado de una invitación (cliente o chofer) para mostrar en /invitar.
 * "no_disponible" = la logística está desactivada.
 */
export type InvitacionEstado =
  | "valida"
  | "usada"
  | "anulada"
  | "vencida"
  | "no_disponible";

export function resolveInvitacionEstado(
  inv: {
    usadoAt: Date | null;
    expiresAt: Date;
    revocadaAt?: Date | null;
    logisticaActiva: boolean;
    /** Ej. la tienda ya tiene usuario de portal por otro camino. */
    yaTieneAcceso?: boolean;
  },
  now: Date = new Date(),
): InvitacionEstado {
  if (inv.usadoAt || inv.yaTieneAcceso) return "usada";
  if (!inv.logisticaActiva) return "no_disponible";
  if (inv.revocadaAt) return "anulada";
  if (inv.expiresAt.getTime() <= now.getTime()) return "vencida";
  return "valida";
}

export function isPlausibleInvitacionToken(token: string) {
  return token.length > 0 && token.length <= MAX_TOKEN_LENGTH;
}

export type ClienteInvitacionEstado = {
  kind: "cliente";
  estado: InvitacionEstado;
  token: string;
  clienteNombre: string;
  logisticaNombre: string;
  expiresAt: Date;
};

export type InvitacionPublica = {
  kind: "cliente";
  token: string;
  clienteNombre: string;
  logisticaNombre: string;
  expiresAt: Date;
};

export type TiendaPendienteAprobacion = {
  userId: string;
  userNombre: string;
  userEmail: string;
  clienteId: string;
  clienteNombre: string;
  registradoAt: Date;
};

function inviteExpiresAt() {
  const d = new Date();
  d.setDate(d.getDate() + INVITE_TTL_DAYS);
  return d;
}

function newToken() {
  return randomBytes(24).toString("base64url");
}

export function buildInvitacionUrl(token: string) {
  return `${publicAppUrl()}/invitar/${token}`;
}

export async function createClienteInvitacionLink(
  logisticaId: string,
  clienteId: string,
  creadoPorId: string,
) {
  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, logisticaId },
    select: { id: true, portalUsers: { select: { id: true }, take: 1 } },
  });
  if (!cliente) return { error: "Cliente no encontrado" as const };
  if (cliente.portalUsers.length > 0) {
    return { error: "Esta tienda ya tiene acceso al portal" as const };
  }

  await prisma.clienteInvitacion.deleteMany({
    where: { clienteId, usadoAt: null, expiresAt: { gt: new Date() } },
  });

  const token = newToken();
  const expiresAt = inviteExpiresAt();

  await prisma.clienteInvitacion.create({
    data: {
      token,
      clienteId,
      logisticaId,
      creadoPorId,
      expiresAt,
    },
  });

  return {
    success: true as const,
    url: buildInvitacionUrl(token),
    expiresAt,
  };
}

export async function getClienteInvitacionEstado(
  token: string,
  now: Date = new Date(),
): Promise<ClienteInvitacionEstado | null> {
  if (!isPlausibleInvitacionToken(token)) return null;

  const inv = await prisma.clienteInvitacion.findUnique({
    where: { token },
    include: {
      cliente: {
        select: {
          nombre: true,
          portalUsers: { select: { id: true }, take: 1 },
        },
      },
      logistica: { select: { nombre: true, activa: true } },
    },
  });
  if (!inv) return null;

  return {
    kind: "cliente",
    estado: resolveInvitacionEstado(
      {
        usadoAt: inv.usadoAt,
        expiresAt: inv.expiresAt,
        logisticaActiva: inv.logistica.activa,
        yaTieneAcceso: inv.cliente.portalUsers.length > 0,
      },
      now,
    ),
    token: inv.token,
    clienteNombre: inv.cliente.nombre,
    logisticaNombre: inv.logistica.nombre,
    expiresAt: inv.expiresAt,
  };
}

export async function getInvitacionPublica(
  token: string,
): Promise<InvitacionPublica | null> {
  const inv = await getClienteInvitacionEstado(token);
  if (!inv || inv.estado !== "valida") return null;

  return {
    kind: "cliente" as const,
    token: inv.token,
    clienteNombre: inv.clienteNombre,
    logisticaNombre: inv.logisticaNombre,
    expiresAt: inv.expiresAt,
  };
}

export async function getTiendasPendientesAprobacion(
  logisticaId: string,
): Promise<TiendaPendienteAprobacion[]> {
  const users = await prisma.user.findMany({
    where: {
      logisticaId,
      rol: "CLIENTE",
      portalPendiente: true,
      activo: false,
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nombre: true,
      email: true,
      createdAt: true,
      cliente: { select: { id: true, nombre: true } },
    },
  });

  return users
    .filter((u) => u.cliente)
    .map((u) => ({
      userId: u.id,
      userNombre: u.nombre,
      userEmail: u.email,
      clienteId: u.cliente!.id,
      clienteNombre: u.cliente!.nombre,
      registradoAt: u.createdAt,
    }));
}

export async function countTiendasPendientesAprobacion(logisticaId: string) {
  return prisma.user.count({
    where: {
      logisticaId,
      rol: "CLIENTE",
      portalPendiente: true,
      activo: false,
    },
  });
}
