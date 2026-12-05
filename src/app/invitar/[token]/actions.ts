"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  getClienteInvitacionEstado,
  type InvitacionEstado,
} from "@/lib/portal-invitacion";
import { getChoferInvitacionEstado } from "@/lib/chofer-invitacion";
import { portalUserEmail } from "@/lib/portal-login-utils";

export type RegistroInvitacionResult =
  | { error: string }
  | {
      success: true;
      /** Identificador para iniciar sesión (email real o sintético del portal). */
      loginId: string;
      /** Lo que la persona escribe en "Email o usuario". */
      loginLabel: string;
    };

/** Se lanza dentro de la transacción si otra pestaña ganó la invitación. */
class InvitacionYaUsadaError extends Error {}

function errorPorEstado(estado: InvitacionEstado | null, logisticaNombre?: string) {
  switch (estado) {
    case "usada":
      return "Esta invitación ya se usó. Iniciá sesión con tu usuario.";
    case "anulada":
      return "Esta invitación fue reemplazada por una más nueva. Usá el último link que te mandaron.";
    case "vencida":
      return logisticaNombre
        ? `Esta invitación venció. Pedile a ${logisticaNombre} un link nuevo.`
        : "Esta invitación venció. Pedile a tu logística un link nuevo.";
    case "no_disponible":
      return "Esta invitación ya no está disponible.";
    default:
      return "El link no es válido.";
  }
}

export async function registrarViaInvitacion(input: {
  token: string;
  password: string;
}): Promise<RegistroInvitacionResult> {
  const token = input.token.trim();
  const password = input.password;

  if (!token || !password) {
    return { error: "Completá la contraseña" };
  }
  if (password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres" };
  }

  const invitacion = await getClienteInvitacionEstado(token);
  if (!invitacion || invitacion.estado !== "valida") {
    return {
      error: errorPorEstado(
        invitacion?.estado ?? null,
        invitacion?.logisticaNombre,
      ),
    };
  }

  const inv = await prisma.clienteInvitacion.findUnique({
    where: { token },
    select: {
      id: true,
      clienteId: true,
      logisticaId: true,
      cliente: { select: { nombre: true } },
    },
  });
  if (!inv) return { error: errorPorEstado(null) };

  const email = portalUserEmail(inv.clienteId);
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Esta tienda ya tiene acceso al portal" };

  const hash = await bcrypt.hash(password, 10);
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      // Reclamar la invitación de forma atómica: dos envíos en paralelo no
      // pueden crear dos cuentas con el mismo link.
      const claimed = await tx.clienteInvitacion.updateMany({
        where: { id: inv.id, usadoAt: null, expiresAt: { gt: now } },
        data: { usadoAt: now },
      });
      if (claimed.count !== 1) throw new InvitacionYaUsadaError();

      const created = await tx.user.create({
        data: {
          email,
          password: hash,
          nombre: inv.cliente.nombre,
          rol: "CLIENTE",
          clienteId: inv.clienteId,
          logisticaId: inv.logisticaId,
          activo: true,
          portalPendiente: false,
        },
      });

      await tx.clienteInvitacion.update({
        where: { id: inv.id },
        data: { userId: created.id },
      });
    });
  } catch (e) {
    if (e instanceof InvitacionYaUsadaError) {
      return { error: errorPorEstado("usada") };
    }
    throw e;
  }

  revalidatePath("/admin/inicio");
  revalidatePath("/admin/clientes");

  return { success: true, loginId: email, loginLabel: inv.cliente.nombre };
}

export async function registrarChoferViaInvitacion(input: {
  token: string;
  email: string;
  password: string;
}): Promise<RegistroInvitacionResult> {
  const token = input.token.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!token || !email || !password) {
    return { error: "Completá email y contraseña" };
  }
  if (password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres" };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Email inválido" };
  }

  const invitacion = await getChoferInvitacionEstado(token);
  if (!invitacion || invitacion.estado !== "valida") {
    return {
      error: errorPorEstado(
        invitacion?.estado ?? null,
        invitacion?.logisticaNombre,
      ),
    };
  }

  const inv = await prisma.choferInvitacion.findUnique({
    where: { token },
    select: {
      id: true,
      logisticaId: true,
      nombre: true,
      telefono: true,
    },
  });
  if (!inv) return { error: errorPorEstado(null) };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Email ya registrado" };

  const hash = await bcrypt.hash(password, 10);
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.choferInvitacion.updateMany({
        where: {
          id: inv.id,
          usadoAt: null,
          revocadaAt: null,
          expiresAt: { gt: now },
        },
        data: { usadoAt: now },
      });
      if (claimed.count !== 1) throw new InvitacionYaUsadaError();

      const created = await tx.user.create({
        data: {
          email,
          password: hash,
          nombre: inv.nombre,
          rol: "CHOFER",
          logisticaId: inv.logisticaId,
          activo: true,
          chofer: {
            create: {
              logisticaId: inv.logisticaId,
              telefono: inv.telefono,
              activo: true,
            },
          },
        },
      });

      await tx.choferInvitacion.update({
        where: { id: inv.id },
        data: { userId: created.id },
      });
    });
  } catch (e) {
    if (e instanceof InvitacionYaUsadaError) {
      return {
        error: "Esta invitación ya no está disponible. Pedí un link nuevo.",
      };
    }
    throw e;
  }

  revalidatePath("/admin/choferes");

  return { success: true, loginId: email, loginLabel: email };
}
