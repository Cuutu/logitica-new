"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { guardarPasswordNueva } from "@/lib/password-change";
import {
  RESET_TTL_ADMIN_MS,
  createPasswordResetToken,
} from "@/lib/password-reset";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import {
  generateTempPassword,
  sendPortalInviteEmail,
  sendPortalPasswordResetEmail,
} from "@/lib/email";
import {
  notifyChoferNuevaRuta,
  notifyChoferParadasAgregadas,
} from "@/lib/push/notify-chofer";
import {
  createClienteInvitacionLink,
} from "@/lib/portal-invitacion";
import { createChoferInvitacionLink } from "@/lib/chofer-invitacion";
import { reoptimizarRuta } from "@/app/admin/rutas/optimize-actions";
import { accionesRuta, estadoRutaReal } from "@/lib/asignacion/estado-ruta";
import { dateKeyAr } from "@/lib/timezone-ar";

export async function createRuta(input: {
  choferId: string;
  fecha: string;
  envioIds: string[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || !input.fecha || input.envioIds.length === 0) {
    return { error: "Chofer, fecha y al menos un envío son obligatorios" };
  }

  const chofer = await prisma.chofer.findFirst({
    where: { id: input.choferId, ...choferWhereLogistica(logisticaId) },
  });
  if (!chofer) return { error: "Chofer no encontrado" };

  const enviosOk = await prisma.envio.count({
    where: {
      id: { in: input.envioIds },
      ...envioWhereLogistica(logisticaId),
    },
  });
  if (enviosOk !== input.envioIds.length) {
    return { error: "Uno o más envíos no pertenecen a tu logística" };
  }

  const fecha = new Date(`${input.fecha}T12:00:00`);

  const ruta = await prisma.ruta.create({
    data: {
      choferId: input.choferId,
      fecha,
      estado: "PLANIFICADA",
    },
  });

  await Promise.all(
    input.envioIds.map((envioId, index) =>
      prisma.envio.update({
        where: { id: envioId },
        data: {
          rutaId: ruta.id,
          orden: index + 1,
          estado: "ASIGNADO",
          postergadoAt: null,
          avisoProximoAt: null,
        },
      }),
    ),
  );

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Ruta",
    entidadId: ruta.id,
    detalle: `${input.envioIds.length} paradas`,
  });

  revalidatePath("/admin/rutas");
  revalidatePath("/admin/envios");
  revalidatePath("/admin");
  notifyChoferNuevaRuta(input.choferId, input.envioIds.length);
  return { success: true, rutaId: ruta.id };
}

const ESTADOS_BLOQUEADOS = ["EN_CAMINO", "ENTREGADO", "FALLIDO"] as const;

export async function updateRuta(input: {
  rutaId: string;
  choferId: string;
  fecha: string;
  envioIds: string[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || !input.fecha || input.envioIds.length === 0) {
    return { error: "Chofer, fecha y al menos un envío son obligatorios" };
  }

  const ruta = await prisma.ruta.findFirst({
    where: { id: input.rutaId, ...rutaWhereLogistica(logisticaId) },
    include: { envios: true },
  });

  if (!ruta) return { error: "Ruta no encontrada" };
  if (!accionesRuta(estadoRutaReal(ruta)).editar) {
    return { error: "Una ruta finalizada no se puede editar" };
  }

  const lockedIds = ruta.envios
    .filter((e) =>
      ESTADOS_BLOQUEADOS.includes(
        e.estado as (typeof ESTADOS_BLOQUEADOS)[number],
      ),
    )
    .map((e) => e.id);

  for (const id of lockedIds) {
    if (!input.envioIds.includes(id)) {
      return {
        error: "No podés quitar paradas ya iniciadas o finalizadas",
      };
    }
  }

  const removedIds = ruta.envios
    .filter((e) => !input.envioIds.includes(e.id))
    .map((e) => e.id);

  const newIds = input.envioIds.filter(
    (id) => !ruta.envios.some((e) => e.id === id),
  );

  if (newIds.length > 0) {
    const nuevos = await prisma.envio.findMany({
      where: {
        id: { in: newIds },
        ...envioWhereLogistica(logisticaId),
      },
      select: { id: true, estado: true, rutaId: true },
    });

    if (nuevos.length !== newIds.length) {
      return { error: "Uno o más envíos no existen" };
    }

    const invalido = nuevos.some(
      (e) => e.estado !== "PENDIENTE" || e.rutaId != null,
    );
    if (invalido) {
      return { error: "Solo podés agregar envíos pendientes sin ruta" };
    }
  }

  const fecha = new Date(`${input.fecha}T12:00:00`);

  await prisma.$transaction(async (tx) => {
    await tx.ruta.update({
      where: { id: input.rutaId },
      data: { choferId: input.choferId, fecha },
    });

    if (removedIds.length > 0) {
      await tx.envio.updateMany({
        where: { id: { in: removedIds }, estado: "ASIGNADO" },
        data: { rutaId: null, orden: null, estado: "PENDIENTE" },
      });
    }

    const existingById = new Map(ruta.envios.map((e) => [e.id, e]));

    await Promise.all(
      input.envioIds.map((envioId, index) => {
        const existing = existingById.get(envioId);
        const estado =
          existing?.estado === "PENDIENTE" || !existing
            ? "ASIGNADO"
            : existing.estado;

        return tx.envio.update({
          where: { id: envioId },
          data: {
            rutaId: input.rutaId,
            orden: index + 1,
            estado,
          },
        });
      }),
    );
  });

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Ruta",
    entidadId: input.rutaId,
    detalle: `${input.envioIds.length} paradas`,
  });

  await reoptimizarRuta(input.rutaId, {
    logisticaId,
    userId: session.user.id,
  });

  revalidatePath("/admin/rutas");
  revalidatePath(`/admin/rutas/${input.rutaId}`);
  revalidatePath("/admin/envios");
  revalidatePath("/admin/mapa");
  revalidatePath("/chofer");
  // El push dice "tu ruta de hoy": no avisar por rutas de otro día.
  if (newIds.length > 0 && input.fecha === dateKeyAr()) {
    notifyChoferParadasAgregadas(input.choferId, newIds.length);
  }
  return { success: true };
}

export async function finalizarRuta(rutaId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
  });
  if (!ruta) return { error: "Ruta no encontrada" };
  if (!accionesRuta(estadoRutaReal(ruta)).finalizar) {
    return {
      error:
        estadoRutaReal(ruta) === "FINALIZADA"
          ? "La ruta ya está finalizada"
          : "La ruta todavía no salió: solo se finalizan rutas en curso",
    };
  }

  await prisma.ruta.update({
    where: { id: rutaId },
    data: { estado: "FINALIZADA" },
  });

  await logAudit({
    userId: session.user.id,
    accion: "FINALIZAR",
    entidad: "Ruta",
    entidadId: rutaId,
  });

  revalidatePath(`/admin/rutas/${rutaId}`);
  revalidatePath("/admin");
  return { success: true };
}

export async function resolverRutaAtrasadaAction(rutaId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const owned = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
    select: { id: true },
  });
  if (!owned) return { error: "Ruta no encontrada" };

  const { resolverRutaAtrasada } = await import("@/lib/rutas/resolver-atrasada");
  const result = await resolverRutaAtrasada(rutaId, logisticaId);

  if ("error" in result && result.error) {
    return { error: result.error };
  }

  await logAudit({
    userId: session.user.id,
    accion: "RESOLVER_ATRASADA",
    entidad: "Ruta",
    entidadId: rutaId,
    detalle:
      result.movidos > 0
        ? `${result.movidos} parada(s) → hoy`
        : "Sin paradas abiertas",
  });

  revalidatePath("/admin");
  revalidatePath("/admin/rutas");
  revalidatePath(`/admin/rutas/${rutaId}`);
  if (result.destinoId) {
    revalidatePath(`/admin/rutas/${result.destinoId}`);
  }
  revalidatePath("/chofer");

  if (result.movidos > 0 && result.destinoId) {
    const ruta = await prisma.ruta.findUnique({
      where: { id: result.destinoId },
      select: { choferId: true },
    });
    if (ruta) {
      notifyChoferParadasAgregadas(ruta.choferId, result.movidos);
    }
  }

  return {
    success: true as const,
    movidos: result.movidos,
    destinoId: result.destinoId,
  };
}

export async function duplicarRuta(rutaId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const ruta = await prisma.ruta.findFirst({
    where: { id: rutaId, ...rutaWhereLogistica(logisticaId) },
    include: {
      envios: { orderBy: { orden: "asc" } },
    },
  });

  if (!ruta) return { error: "Ruta no encontrada" };

  const pendientes = await prisma.envio.findMany({
    where: {
      estado: "PENDIENTE",
      rutaId: null,
      ...envioWhereLogistica(logisticaId),
    },
    orderBy: { createdAt: "asc" },
  });

  if (pendientes.length === 0) {
    return { error: "No hay envíos pendientes para armar la ruta duplicada" };
  }

  const fecha = new Date();
  fecha.setHours(12, 0, 0, 0);

  const nueva = await prisma.ruta.create({
    data: {
      choferId: ruta.choferId,
      fecha,
      estado: "PLANIFICADA",
    },
  });

  await Promise.all(
    pendientes.map((envio, index) =>
      prisma.envio.update({
        where: { id: envio.id },
        data: {
          rutaId: nueva.id,
          orden: index + 1,
          estado: "ASIGNADO",
        },
      }),
    ),
  );

  await logAudit({
    userId: session.user.id,
    accion: "DUPLICAR",
    entidad: "Ruta",
    entidadId: nueva.id,
    detalle: `Desde ${rutaId.slice(0, 8)} · ${pendientes.length} paradas`,
  });

  revalidatePath("/admin/rutas");
  revalidatePath("/admin/envios");
  revalidatePath("/admin");
  notifyChoferNuevaRuta(ruta.choferId, pendientes.length);
  return { success: true, rutaId: nueva.id };
}

export async function createCliente(input: {
  nombre: string;
  telefono?: string;
  email?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.nombre.trim()) return { error: "Nombre obligatorio" };

  const cliente = await prisma.cliente.create({
    data: {
      logisticaId,
      nombre: input.nombre.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Cliente",
    entidadId: cliente.id,
    detalle: cliente.nombre,
  });

  revalidatePath("/admin/clientes");
  const { scheduleOnboardingReconcile } = await import(
    "@/lib/onboarding/reconcile"
  );
  scheduleOnboardingReconcile(logisticaId);
  return { success: true as const, clienteId: cliente.id };
}

export async function updateCliente(
  id: string,
  input: {
    nombre: string;
    telefono?: string;
    email?: string;
  },
) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const existing = await prisma.cliente.findFirst({
    where: { id, ...clienteWhereLogistica(logisticaId) },
  });
  if (!existing) return { error: "Cliente no encontrado" };

  await prisma.cliente.update({
    where: { id },
    data: {
      nombre: input.nombre.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Cliente",
    entidadId: id,
    detalle: input.nombre.trim(),
  });

  revalidatePath("/admin/clientes");
  return { success: true };
}

export async function deleteCliente(clienteId: string, confirmNombre: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...clienteWhereLogistica(logisticaId) },
    include: {
      _count: { select: { envios: true } },
    },
  });

  if (!cliente) return { error: "Cliente no encontrado" };

  if (confirmNombre.trim() !== cliente.nombre) {
    return { error: "El nombre no coincide" };
  }

  if (cliente._count.envios > 0) {
    return {
      error: `No se puede borrar: tiene ${cliente._count.envios} envío${
        cliente._count.envios === 1 ? "" : "s"
      } asociado${cliente._count.envios === 1 ? "" : "s"}`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.deleteMany({
      where: { clienteId, rol: "CLIENTE", logisticaId },
    });
    await tx.cliente.delete({ where: { id: clienteId } });
  });

  await logAudit({
    userId: session.user.id,
    accion: "ELIMINAR",
    entidad: "Cliente",
    entidadId: clienteId,
    detalle: cliente.nombre,
  });

  revalidatePath("/admin/clientes");
  revalidatePath("/admin/liquidaciones/clientes");
  revalidatePath("/admin/inicio");
  return { success: true as const };
}

export async function createChofer(input: {
  nombre: string;
  email: string;
  password: string;
  telefono?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const email = input.email.trim().toLowerCase();

  if (!input.nombre.trim() || !email || !input.password) {
    return { error: "Nombre, email y contraseña son obligatorios" };
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Email ya registrado" };

  const hash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hash,
      nombre: input.nombre.trim(),
      rol: "CHOFER",
      logisticaId,
      chofer: {
        create: {
          logisticaId,
          telefono: input.telefono?.trim() || "",
          activo: true,
        },
      },
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Chofer",
    entidadId: user.id,
    detalle: input.nombre.trim(),
  });

  revalidatePath("/admin/choferes");
  const { scheduleOnboardingReconcile } = await import(
    "@/lib/onboarding/reconcile"
  );
  scheduleOnboardingReconcile(logisticaId);
  return { success: true };
}

export async function createChoferYLinkInvitacion(input: {
  nombre: string;
  telefono?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const result = await createChoferInvitacionLink({
    logisticaId,
    creadoPorId: session.user.id,
    nombre: input.nombre,
    telefono: input.telefono,
  });

  if ("error" in result && result.error) return result;

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "ChoferInvitacion",
    entidadId: logisticaId,
    detalle: `Link invitación chofer — ${input.nombre.trim()}`,
  });

  revalidatePath("/admin/choferes");
  return result;
}

export async function toggleChoferActivo(choferId: string, activo: boolean) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const chofer = await prisma.chofer.findFirst({
    where: { id: choferId, ...choferWhereLogistica(logisticaId) },
  });
  if (!chofer) return { error: "Chofer no encontrado" };

  await prisma.chofer.update({
    where: { id: choferId },
    data: { activo },
  });

  await logAudit({
    userId: session.user.id,
    accion: activo ? "ACTIVAR" : "DESACTIVAR",
    entidad: "Chofer",
    entidadId: choferId,
  });

  revalidatePath("/admin/choferes");
  return { success: true };
}

export async function toggleChoferUbicacion(
  choferId: string,
  ubicacionHabilitada: boolean,
) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const chofer = await prisma.chofer.findFirst({
    where: { id: choferId, ...choferWhereLogistica(logisticaId) },
  });
  if (!chofer) return { error: "Chofer no encontrado" };

  await prisma.chofer.update({
    where: { id: choferId },
    data: { ubicacionHabilitada },
  });

  await logAudit({
    userId: session.user.id,
    accion: ubicacionHabilitada ? "GPS_ACTIVAR" : "GPS_DESACTIVAR",
    entidad: "Chofer",
    entidadId: choferId,
  });

  revalidatePath("/admin/choferes");
  revalidatePath(`/admin/choferes/${choferId}`);
  return { success: true };
}

export async function createUsuarioPortal(input: {
  clienteId: string;
  email: string;
  password: string;
  nombre?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.clienteId || !input.email.trim() || !input.password) {
    return { error: "Cliente, email y contraseña son obligatorios" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });

  if (!cliente) return { error: "Cliente no encontrado" };

  const email = input.email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Email ya registrado" };

  const hash = await bcrypt.hash(input.password, 10);

  await prisma.user.create({
    data: {
      email,
      password: hash,
      nombre: input.nombre?.trim() || cliente.nombre,
      rol: "CLIENTE",
      clienteId: input.clienteId,
      logisticaId,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "UsuarioPortal",
    entidadId: input.clienteId,
    detalle: `${cliente.nombre} — ${email}`,
  });

  revalidatePath("/admin/clientes");
  return { success: true };
}

export async function inviteUsuarioPortal(input: {
  clienteId: string;
  email: string;
  nombre?: string;
  sendEmail?: boolean;
}) {
  const password = generateTempPassword();
  const result = await createUsuarioPortal({
    clienteId: input.clienteId,
    email: input.email,
    password,
    nombre: input.nombre,
  });

  if ("error" in result && result.error) return result;

  const cliente = await prisma.cliente.findUnique({
    where: { id: input.clienteId },
    select: { nombre: true },
  });

  let emailResult: { sent: boolean; error?: string } = { sent: false };
  if (input.sendEmail !== false) {
    const sent = await sendPortalInviteEmail({
      to: input.email.trim(),
      nombre: input.nombre?.trim() || cliente?.nombre || "Usuario",
      clienteNombre: cliente?.nombre ?? "tu empresa",
      password,
    });
    emailResult = sent.sent ? { sent: true } : { sent: false, error: sent.error };
  }

  return {
    success: true as const,
    password: emailResult.sent ? undefined : password,
    emailSent: emailResult.sent,
    emailError: emailResult.error,
  };
}

export async function toggleUsuarioPortalActivo(input: {
  userId: string;
  clienteId: string;
  activo: boolean;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      clienteId: input.clienteId,
      rol: "CLIENTE",
      logisticaId,
    },
  });
  if (!user) return { error: "Usuario no encontrado" };

  await prisma.user.update({
    where: { id: input.userId },
    data: { activo: input.activo },
  });

  await logAudit({
    userId: session.user.id,
    accion: input.activo ? "ACTIVAR" : "DESACTIVAR",
    entidad: "UsuarioPortal",
    entidadId: input.userId,
    detalle: user.email,
  });

  revalidatePath("/admin/clientes");
  return { success: true };
}

export async function deleteUsuarioPortal(input: {
  userId: string;
  clienteId: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      clienteId: input.clienteId,
      rol: "CLIENTE",
      logisticaId,
    },
  });
  if (!user) return { error: "Usuario no encontrado" };

  await prisma.user.delete({ where: { id: input.userId } });

  await logAudit({
    userId: session.user.id,
    accion: "ELIMINAR",
    entidad: "UsuarioPortal",
    entidadId: input.userId,
    detalle: user.email,
  });

  revalidatePath("/admin/clientes");
  return { success: true };
}

export async function resetUsuarioPortalPassword(input: {
  userId: string;
  clienteId: string;
  sendEmail?: boolean;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      clienteId: input.clienteId,
      rol: "CLIENTE",
      logisticaId,
    },
  });
  if (!user) return { error: "Usuario no encontrado" };

  const password = generateTempPassword();
  const hash = await bcrypt.hash(password, 10);

  await prisma.$transaction((tx) =>
    guardarPasswordNueva(tx, {
      userId: input.userId,
      hash,
      data: { activo: true },
    }),
  );

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "UsuarioPortal",
    entidadId: input.userId,
    detalle: `Reset password — ${user.email}`,
  });

  let emailSent = false;
  let emailError: string | undefined;
  if (input.sendEmail !== false) {
    const sent = await sendPortalPasswordResetEmail({
      to: user.email,
      nombre: user.nombre,
      password,
    });
    emailSent = sent.sent;
    if (!sent.sent) emailError = sent.error;
  }

  revalidatePath("/admin/clientes");
  return {
    success: true as const,
    password: emailSent ? undefined : password,
    emailSent,
    emailError,
  };
}

/**
 * Link para que un usuario del portal de tiendas elija una contraseña nueva.
 * Vence en 24 h, un solo uso, y anula los links pendientes anteriores.
 */
export async function generarLinkCambioPasswordPortal(input: {
  userId: string;
  clienteId: string;
}): Promise<
  { error: string } | { success: true; url: string; expiresAt: string }
> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      clienteId: input.clienteId,
      rol: "CLIENTE",
      logisticaId,
      cliente: { logisticaId },
    },
    select: { id: true, nombre: true, email: true, activo: true },
  });
  if (!user) return { error: "Usuario no encontrado" };
  if (!user.activo) {
    return { error: "El usuario está desactivado: activalo primero" };
  }

  const { url, expiresAt } = await createPasswordResetToken({
    userId: user.id,
    creadoPorId: session.user.id,
    ttlMs: RESET_TTL_ADMIN_MS,
    anularPendientes: true,
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "PasswordResetToken",
    entidadId: user.id,
    detalle: `Link para cambiar la contraseña del portal — ${user.email}`,
  });

  return { success: true, url, expiresAt: expiresAt.toISOString() };
}

export async function generarLinkInvitacionPortal(clienteId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const result = await createClienteInvitacionLink(
    logisticaId,
    clienteId,
    session.user.id,
  );

  if ("error" in result && result.error) return result;

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "ClienteInvitacion",
    entidadId: clienteId,
    detalle: "Link de invitación portal",
  });

  return result;
}

export async function createClienteYLinkInvitacion(input: {
  nombre: string;
  telefono?: string;
}) {
  const created = await createCliente({
    nombre: input.nombre,
    telefono: input.telefono,
  });

  if ("error" in created && created.error) return created;
  if (!("clienteId" in created) || !created.clienteId) {
    return { error: "No se pudo crear el cliente" };
  }

  const link = await generarLinkInvitacionPortal(created.clienteId);
  if ("error" in link && link.error) return link;

  return {
    success: true as const,
    clienteId: created.clienteId,
    url: link.url,
    expiresAt: link.expiresAt,
  };
}

export async function aceptarTiendaPortal(userId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      logisticaId,
      rol: "CLIENTE",
      portalPendiente: true,
      activo: false,
    },
    include: { cliente: { select: { nombre: true } } },
  });
  if (!user) return { error: "Solicitud no encontrada" };

  await prisma.user.update({
    where: { id: userId },
    data: { activo: true, portalPendiente: false },
  });

  await logAudit({
    userId: session.user.id,
    accion: "ACTIVAR",
    entidad: "UsuarioPortal",
    entidadId: userId,
    detalle: `${user.cliente?.nombre ?? "Tienda"} — ${user.email}`,
  });

  revalidatePath("/admin/clientes");
  revalidatePath("/admin/inicio");
  return { success: true as const };
}

export async function rechazarTiendaPortal(userId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      logisticaId,
      rol: "CLIENTE",
      portalPendiente: true,
      activo: false,
    },
    include: { cliente: { select: { nombre: true } } },
  });
  if (!user) return { error: "Solicitud no encontrada" };

  await prisma.user.delete({ where: { id: userId } });

  await logAudit({
    userId: session.user.id,
    accion: "ELIMINAR",
    entidad: "UsuarioPortal",
    entidadId: userId,
    detalle: `Rechazado — ${user.cliente?.nombre ?? "Tienda"} — ${user.email}`,
  });

  revalidatePath("/admin/clientes");
  revalidatePath("/admin/inicio");
  return { success: true as const };
}

export async function testWhatsApp(telefono: string) {
  await requireAdminWriteAction();

  const { isWhatsAppConfigured, whatsAppTestTemplate } = await import(
    "@/lib/whatsapp/config"
  );
  const { getWhatsAppTestCandidates } = await import("@/lib/whatsapp/phone");
  const { sendWhatsAppTemplate } = await import("@/lib/whatsapp/client");

  if (!isWhatsAppConfigured()) {
    return {
      error:
        "WhatsApp no configurado. Revisá WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID.",
    };
  }

  const candidates = getWhatsAppTestCandidates(telefono);
  if (candidates.length === 0) {
    return { error: "Teléfono inválido. Usá formato +54911… o 54911…" };
  }

  const template = whatsAppTestTemplate();
  const payload = { template, bodyParams: [] as string[] };
  const attempts: string[] = [];

  for (const to of candidates) {
    attempts.push(to);
    const result = await sendWhatsAppTemplate({ to, ...payload });
    if (result.ok) {
      const usedAlternate = to !== candidates[0];
      return {
        success: true as const,
        messageId: result.messageId,
        to,
        warning: usedAlternate
          ? `Meta aceptó +${to} (no el +${candidates[0]}). Guardá envíos con ese formato.`
          : undefined,
      };
    }
  }

  return {
    error: [
      `Meta rechazó todos los formatos probados: ${attempts.map((n) => `+${n}`).join(", ")}.`,
      "1) ¿Confirmaste el código en WhatsApp al agregar el número?",
      "2) En API Setup → Send message: ¿llega desde el panel Meta?",
      "3) Regenerá token temporal y reiniciá npm run dev.",
    ].join(" "),
  };
}

export async function testEmail(to: string) {
  await requireAdminWriteAction();

  const { isEmailConfigured } = await import("@/lib/email/config");
  const { sendEmail } = await import("@/lib/email/send");
  const { envioEnCaminoEmailDemo } = await import("@/lib/email/templates");

  if (!isEmailConfigured()) {
    return {
      error: "Email no configurado. Revisá BREVO_API_KEY y EMAIL_FROM en .env.local.",
    };
  }

  const base = process.env.AUTH_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
  const content = envioEnCaminoEmailDemo(`${base}/seguimiento/demo`);

  const result = await sendEmail({ to: to.trim(), ...content });
  if (!result.sent) return { error: result.error };

  return { success: true as const, to: to.trim() };
}

export async function updateLogisticaDeposito(input: {
  direccion: string;
  lat: number;
  lng: number;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const direccion = input.direccion?.trim();
  if (!direccion) return { error: "La dirección del depósito es obligatoria" };
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) {
    return {
      error: "Elegí una dirección del listado para obtener las coordenadas",
    };
  }

  await prisma.logistica.update({
    where: { id: logisticaId },
    data: {
      depositoDireccion: direccion,
      depositoLat: input.lat,
      depositoLng: input.lng,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "ACTUALIZAR",
    entidad: "Logistica",
    entidadId: logisticaId,
    detalle: `Depósito: ${direccion}`,
  });

  revalidatePath("/admin/rutas");
  revalidatePath("/admin/mapa");

  return { success: true as const };
}
