import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import {
  buildInvitacionUrl,
  isPlausibleInvitacionToken,
  resolveInvitacionEstado,
  type InvitacionEstado,
} from "@/lib/portal-invitacion";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";

const INVITE_TTL_DAYS = 7;

export type ChoferInvitacionPublica = {
  kind: "chofer";
  token: string;
  choferNombre: string;
  logisticaNombre: string;
  expiresAt: Date;
};

export type ChoferInvitacionEstado = ChoferInvitacionPublica & {
  estado: InvitacionEstado;
};

export type ChoferInvitacionPendiente = {
  id: string;
  nombre: string;
  telefono: string;
  expiresAt: Date;
  createdAt: Date;
  url: string;
};

function inviteExpiresAt(now: Date) {
  const d = new Date(now);
  d.setDate(d.getDate() + INVITE_TTL_DAYS);
  return d;
}

function newToken() {
  return randomBytes(24).toString("base64url");
}

/**
 * Clave para comparar teléfonos escritos distinto ("011 15 …" vs "+54 9 11 …").
 * null si no hay dígitos (sin teléfono no se puede saber si es la misma persona).
 */
export function telefonoInvitacionKey(telefono: string | null | undefined) {
  const normalized = normalizeWhatsAppPhone(telefono);
  if (normalized) return normalized;
  const digits = (telefono ?? "").replace(/\D/g, "");
  return digits || null;
}

/** Filtro de invitaciones de chofer que todavía se pueden usar. */
export function choferInvitacionPendienteWhere(logisticaId: string, now: Date) {
  return {
    logisticaId,
    usadoAt: null,
    revocadaAt: null,
    expiresAt: { gt: now },
  };
}

export async function createChoferInvitacionLink(input: {
  logisticaId: string;
  creadoPorId: string;
  nombre: string;
  telefono?: string;
}) {
  const nombre = input.nombre.trim();
  const telefono = input.telefono?.trim() || "";
  if (!nombre) {
    return { error: "Nombre es obligatorio" as const };
  }

  const now = new Date();
  const token = newToken();
  const expiresAt = inviteExpiresAt(now);
  const key = telefonoInvitacionKey(telefono);

  const anuladas = await prisma.$transaction(async (tx) => {
    let anuladasCount = 0;
    if (key) {
      // Una invitación nueva para el mismo teléfono anula las anteriores.
      const pendientes = await tx.choferInvitacion.findMany({
        where: choferInvitacionPendienteWhere(input.logisticaId, now),
        select: { id: true, telefono: true },
      });
      const ids = pendientes
        .filter((p) => telefonoInvitacionKey(p.telefono) === key)
        .map((p) => p.id);
      if (ids.length > 0) {
        const res = await tx.choferInvitacion.updateMany({
          where: { id: { in: ids }, usadoAt: null, revocadaAt: null },
          data: { revocadaAt: now },
        });
        anuladasCount = res.count;
      }
    }

    await tx.choferInvitacion.create({
      data: {
        token,
        logisticaId: input.logisticaId,
        creadoPorId: input.creadoPorId,
        nombre,
        telefono,
        expiresAt,
      },
    });
    return anuladasCount;
  });

  return {
    success: true as const,
    url: buildInvitacionUrl(token),
    expiresAt,
    anuladas,
  };
}

export async function getChoferInvitacionEstado(
  token: string,
  now: Date = new Date(),
): Promise<ChoferInvitacionEstado | null> {
  if (!isPlausibleInvitacionToken(token)) return null;

  const inv = await prisma.choferInvitacion.findUnique({
    where: { token },
    include: {
      logistica: { select: { nombre: true, activa: true } },
    },
  });
  if (!inv) return null;

  return {
    kind: "chofer",
    estado: resolveInvitacionEstado(
      {
        usadoAt: inv.usadoAt,
        expiresAt: inv.expiresAt,
        revocadaAt: inv.revocadaAt,
        logisticaActiva: inv.logistica.activa,
      },
      now,
    ),
    token: inv.token,
    choferNombre: inv.nombre,
    logisticaNombre: inv.logistica.nombre,
    expiresAt: inv.expiresAt,
  };
}

export async function getChoferInvitacionPublica(
  token: string,
): Promise<ChoferInvitacionPublica | null> {
  const inv = await getChoferInvitacionEstado(token);
  if (!inv || inv.estado !== "valida") return null;

  return {
    kind: "chofer",
    token: inv.token,
    choferNombre: inv.choferNombre,
    logisticaNombre: inv.logisticaNombre,
    expiresAt: inv.expiresAt,
  };
}

/** Invitaciones no usadas, no vencidas y no anuladas (más nuevas primero). */
export async function listChoferInvitacionesPendientes(
  logisticaId: string,
  now: Date = new Date(),
): Promise<ChoferInvitacionPendiente[]> {
  const rows = await prisma.choferInvitacion.findMany({
    where: choferInvitacionPendienteWhere(logisticaId, now),
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      token: true,
      nombre: true,
      telefono: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    telefono: r.telefono,
    expiresAt: r.expiresAt,
    createdAt: r.createdAt,
    url: buildInvitacionUrl(r.token),
  }));
}

/** Anula una invitación pendiente de la logística (no toca las ya usadas). */
export async function anularChoferInvitacion(input: {
  logisticaId: string;
  invitacionId: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const res = await prisma.choferInvitacion.updateMany({
    where: {
      id: input.invitacionId,
      logisticaId: input.logisticaId,
      usadoAt: null,
      revocadaAt: null,
    },
    data: { revocadaAt: now },
  });
  if (res.count !== 1) {
    return { error: "La invitación ya no está pendiente" as const };
  }
  return { success: true as const };
}
