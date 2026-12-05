"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { guardarPasswordNueva } from "@/lib/password-change";
import { requireSuperAdminAction } from "@/lib/tenant";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createLogistica(input: {
  nombre: string;
  slug?: string;
  adminEmail: string;
  adminNombre: string;
  adminPassword: string;
}) {
  const session = await requireSuperAdminAction();

  const nombre = input.nombre.trim();
  const slug = slugify(input.slug?.trim() || nombre);
  const email = input.adminEmail.trim().toLowerCase();

  if (!nombre || !slug || !email || !input.adminPassword) {
    return { error: "Completá todos los campos obligatorios" };
  }

  const slugTaken = await prisma.logistica.findUnique({ where: { slug } });
  if (slugTaken) return { error: "El slug ya existe" };

  const emailTaken = await prisma.user.findUnique({ where: { email } });
  if (emailTaken) return { error: "Email de admin ya registrado" };

  const hash = await bcrypt.hash(input.adminPassword, 10);

  const logistica = await prisma.logistica.create({
    data: {
      nombre,
      slug,
      users: {
        create: {
          email,
          password: hash,
          nombre: input.adminNombre.trim() || nombre,
          rol: "ADMIN",
        },
      },
      onboarding: {
        create: {},
      },
    },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: logistica.id,
    accion: "CREAR_LOGISTICA",
    entidad: "Logistica",
    entidadId: logistica.id,
    detalle: `${nombre} (${slug}) · admin ${email}`,
  });

  const { reconcileLogisticaOnboarding } = await import(
    "@/lib/onboarding/reconcile"
  );
  await reconcileLogisticaOnboarding(logistica.id);

  revalidatePath("/superadmin");
  revalidatePath("/superadmin/logisticas");
  revalidatePath("/superadmin/onboarding");
  revalidatePath("/superadmin/auditoria");
  return { success: true, id: logistica.id };
}

export async function toggleLogisticaActiva(id: string, activa: boolean) {
  const session = await requireSuperAdminAction();

  const before = await prisma.logistica.findUnique({
    where: { id },
    select: { nombre: true, activa: true },
  });
  if (!before) return { error: "Logística no encontrada" };

  await prisma.$transaction([
    prisma.logistica.update({
      where: { id },
      data: { activa },
    }),
    prisma.user.updateMany({
      where: { logisticaId: id, rol: { not: "SUPERADMIN" } },
      data: { activo: activa },
    }),
  ]);

  await logAudit({
    userId: session.user.id,
    logisticaId: id,
    accion: activa ? "ACTIVAR_LOGISTICA" : "DESACTIVAR_LOGISTICA",
    entidad: "Logistica",
    entidadId: id,
    detalle: `${before.nombre}: ${before.activa ? "activa" : "inactiva"} → ${activa ? "activa" : "inactiva"}`,
  });

  revalidatePath("/superadmin/logisticas");
  revalidatePath(`/superadmin/logisticas/${id}`);
  revalidatePath("/superadmin/auditoria");
  return { success: true };
}

export async function resetLogisticaAdminPassword(input: {
  logisticaId: string;
  userId: string;
  newPassword?: string;
}) {
  const session = await requireSuperAdminAction();

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      logisticaId: input.logisticaId,
      rol: { in: ["ADMIN", "SUPERVISOR"] },
    },
  });

  if (!user) return { error: "Usuario admin no encontrado" };

  const password =
    input.newPassword?.trim() ||
    `Tmp-${Math.random().toString(36).slice(2, 8)}!1`;
  const hash = await bcrypt.hash(password, 10);

  await prisma.$transaction((tx) =>
    guardarPasswordNueva(tx, { userId: user.id, hash, data: { activo: true } }),
  );

  await logAudit({
    userId: session.user.id,
    logisticaId: input.logisticaId,
    accion: "RESET_PASSWORD_ADMIN",
    entidad: "User",
    entidadId: user.id,
    detalle: user.email,
  });

  revalidatePath(`/superadmin/logisticas/${input.logisticaId}`);
  revalidatePath("/superadmin/auditoria");
  return { success: true as const, password, email: user.email };
}

export async function toggleLogisticaAdminActivo(input: {
  logisticaId: string;
  userId: string;
  activo: boolean;
}) {
  const session = await requireSuperAdminAction();

  const user = await prisma.user.findFirst({
    where: {
      id: input.userId,
      logisticaId: input.logisticaId,
      rol: { in: ["ADMIN", "SUPERVISOR"] },
    },
  });

  if (!user) return { error: "Usuario admin no encontrado" };

  await prisma.user.update({
    where: { id: user.id },
    data: { activo: input.activo },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: input.logisticaId,
    accion: input.activo ? "ACTIVAR_ADMIN" : "DESACTIVAR_ADMIN",
    entidad: "User",
    entidadId: user.id,
    detalle: `${user.email} → ${input.activo ? "activo" : "inactivo"}`,
  });

  revalidatePath(`/superadmin/logisticas/${input.logisticaId}`);
  revalidatePath("/superadmin/auditoria");
  return { success: true };
}

export async function updateLogistica(
  id: string,
  input: { nombre: string; slug: string },
) {
  const session = await requireSuperAdminAction();

  const nombre = input.nombre.trim();
  const slug = slugify(input.slug);

  if (!nombre || !slug) return { error: "Nombre y slug obligatorios" };

  const conflict = await prisma.logistica.findFirst({
    where: { slug, NOT: { id } },
  });
  if (conflict) return { error: "Slug ya en uso" };

  const before = await prisma.logistica.findUnique({
    where: { id },
    select: { nombre: true, slug: true },
  });
  if (!before) return { error: "Logística no encontrada" };

  await prisma.logistica.update({
    where: { id },
    data: { nombre, slug },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: id,
    accion: "ACTUALIZAR_LOGISTICA",
    entidad: "Logistica",
    entidadId: id,
    detalle: `${before.nombre} (${before.slug}) → ${nombre} (${slug})`,
  });

  revalidatePath("/superadmin/logisticas");
  revalidatePath(`/superadmin/logisticas/${id}`);
  revalidatePath("/superadmin/auditoria");
  return { success: true };
}

export async function updateLogisticaPrecio(
  id: string,
  precioPorEntrega: number,
) {
  const session = await requireSuperAdminAction();
  const { normalizePrecioPorEntrega } = await import(
    "@/lib/superadmin/platform-billing"
  );
  const precio = normalizePrecioPorEntrega(precioPorEntrega);
  if (typeof precio === "object") return precio;

  const before = await prisma.logistica.findUnique({
    where: { id },
    select: { nombre: true, precioPorEntrega: true },
  });
  if (!before) return { error: "Logística no encontrada" };

  await prisma.logistica.update({
    where: { id },
    data: { precioPorEntrega: precio },
  });

  const prev = Number(before.precioPorEntrega);
  await logAudit({
    userId: session.user.id,
    logisticaId: id,
    accion: "CAMBIAR_PRECIO_ENTREGA",
    entidad: "Logistica",
    entidadId: id,
    detalle: `${before.nombre}: $${prev} → $${precio}/paquete entregado`,
  });

  revalidatePath("/superadmin");
  revalidatePath("/superadmin/logisticas");
  revalidatePath(`/superadmin/logisticas/${id}`);
  revalidatePath("/superadmin/liquidaciones");
  revalidatePath("/superadmin/auditoria");
  return { success: true as const };
}

export async function updateLogisticaBranding(
  id: string,
  input: { logoUrl?: string; colorPrimary?: string },
) {
  const session = await requireSuperAdminAction();

  const logoUrl = input.logoUrl?.trim() || null;
  const colorPrimary = input.colorPrimary?.trim() || null;

  if (colorPrimary && !/^#[0-9A-Fa-f]{6}$/.test(colorPrimary)) {
    return { error: "Color inválido. Usá formato #RRGGBB" };
  }

  if (logoUrl) {
    try {
      new URL(logoUrl);
    } catch {
      return { error: "URL de logo inválida" };
    }
  }

  await prisma.logistica.update({
    where: { id },
    data: { logoUrl, colorPrimary },
  });

  await logAudit({
    userId: session.user.id,
    logisticaId: id,
    accion: "ACTUALIZAR_BRANDING",
    entidad: "Logistica",
    entidadId: id,
    detalle: `logo=${logoUrl ?? "—"} · color=${colorPrimary ?? "—"}`,
  });

  revalidatePath(`/superadmin/logisticas/${id}`);
  revalidatePath("/superadmin/auditoria");
  return { success: true };
}

export async function getLogisticaDeletePreflightAction(logisticaId: string) {
  await requireSuperAdminAction();
  const { getLogisticaDependencyCounts } = await import(
    "@/lib/superadmin/delete-logistica"
  );
  const { evaluateDeleteLogistica } = await import(
    "@/lib/superadmin/delete-logistica-policy"
  );

  const logistica = await prisma.logistica.findUnique({
    where: { id: logisticaId },
    select: { id: true, nombre: true, slug: true, activa: true },
  });
  if (!logistica) return { error: "Logística no encontrada" as const };

  const counts = await getLogisticaDependencyCounts(logisticaId);
  const decision = evaluateDeleteLogistica(counts);
  return { logistica, counts, decision };
}

export async function deleteLogisticaPermanenteAction(input: {
  logisticaId: string;
  typedName: string;
  acceptedIrreversible: boolean;
}) {
  const session = await requireSuperAdminAction();
  const { deleteLogisticaPermanente } = await import(
    "@/lib/superadmin/delete-logistica"
  );

  const result = await deleteLogisticaPermanente({
    logisticaId: input.logisticaId,
    typedName: input.typedName,
    acceptedIrreversible: input.acceptedIrreversible,
    actorUserId: session.user.id,
  });

  if ("error" in result) return result;

  revalidatePath("/superadmin");
  revalidatePath("/superadmin/logisticas");
  revalidatePath("/superadmin/liquidaciones");
  revalidatePath("/superadmin/auditoria");
  return { success: true as const };
}
