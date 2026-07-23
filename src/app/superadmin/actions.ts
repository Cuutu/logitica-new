"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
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
  await requireSuperAdminAction();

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
    },
  });

  revalidatePath("/superadmin");
  revalidatePath("/superadmin/logisticas");
  return { success: true, id: logistica.id };
}

export async function toggleLogisticaActiva(id: string, activa: boolean) {
  await requireSuperAdminAction();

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

  revalidatePath("/superadmin/logisticas");
  revalidatePath(`/superadmin/logisticas/${id}`);
  return { success: true };
}

export async function resetLogisticaAdminPassword(input: {
  logisticaId: string;
  userId: string;
  newPassword?: string;
}) {
  await requireSuperAdminAction();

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

  await prisma.user.update({
    where: { id: user.id },
    data: { password: hash, activo: true },
  });

  revalidatePath(`/superadmin/logisticas/${input.logisticaId}`);
  return { success: true as const, password, email: user.email };
}

export async function toggleLogisticaAdminActivo(input: {
  logisticaId: string;
  userId: string;
  activo: boolean;
}) {
  await requireSuperAdminAction();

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

  revalidatePath(`/superadmin/logisticas/${input.logisticaId}`);
  return { success: true };
}

export async function updateLogistica(
  id: string,
  input: { nombre: string; slug: string },
) {
  await requireSuperAdminAction();

  const nombre = input.nombre.trim();
  const slug = slugify(input.slug);

  if (!nombre || !slug) return { error: "Nombre y slug obligatorios" };

  const conflict = await prisma.logistica.findFirst({
    where: { slug, NOT: { id } },
  });
  if (conflict) return { error: "Slug ya en uso" };

  await prisma.logistica.update({
    where: { id },
    data: { nombre, slug },
  });

  revalidatePath("/superadmin/logisticas");
  revalidatePath(`/superadmin/logisticas/${id}`);
  return { success: true };
}

export async function updateLogisticaBranding(
  id: string,
  input: { logoUrl?: string; colorPrimary?: string },
) {
  await requireSuperAdminAction();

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

  revalidatePath(`/superadmin/logisticas/${id}`);
  return { success: true };
}
