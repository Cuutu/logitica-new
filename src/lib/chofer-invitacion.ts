import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { buildInvitacionUrl } from "@/lib/portal-invitacion";

const INVITE_TTL_DAYS = 7;

export type ChoferInvitacionPublica = {
  kind: "chofer";
  token: string;
  choferNombre: string;
  logisticaNombre: string;
  expiresAt: Date;
};

function inviteExpiresAt() {
  const d = new Date();
  d.setDate(d.getDate() + INVITE_TTL_DAYS);
  return d;
}

function newToken() {
  return randomBytes(24).toString("base64url");
}

export async function createChoferInvitacionLink(input: {
  logisticaId: string;
  creadoPorId: string;
  nombre: string;
  telefono: string;
}) {
  const nombre = input.nombre.trim();
  const telefono = input.telefono.trim();
  if (!nombre || !telefono) {
    return { error: "Nombre y teléfono son obligatorios" as const };
  }

  const token = newToken();
  const expiresAt = inviteExpiresAt();

  await prisma.choferInvitacion.create({
    data: {
      token,
      logisticaId: input.logisticaId,
      creadoPorId: input.creadoPorId,
      nombre,
      telefono,
      expiresAt,
    },
  });

  return {
    success: true as const,
    url: buildInvitacionUrl(token),
    expiresAt,
  };
}

export async function getChoferInvitacionPublica(
  token: string,
): Promise<ChoferInvitacionPublica | null> {
  const inv = await prisma.choferInvitacion.findUnique({
    where: { token },
    include: {
      logistica: { select: { nombre: true, activa: true } },
    },
  });

  if (!inv || inv.usadoAt || inv.expiresAt < new Date() || !inv.logistica.activa) {
    return null;
  }

  return {
    kind: "chofer",
    token: inv.token,
    choferNombre: inv.nombre,
    logisticaNombre: inv.logistica.nombre,
    expiresAt: inv.expiresAt,
  };
}
