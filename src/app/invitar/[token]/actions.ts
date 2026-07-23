"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getInvitacionPublica } from "@/lib/portal-invitacion";
import { portalUserEmail } from "@/lib/portal-login-utils";

export async function registrarViaInvitacion(input: {
  token: string;
  password: string;
}) {
  const token = input.token.trim();
  const password = input.password;

  if (!token || !password) {
    return { error: "Completá la contraseña" };
  }
  if (password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres" };
  }

  const invitacion = await getInvitacionPublica(token);
  if (!invitacion) {
    return { error: "Link inválido o vencido" };
  }

  const inv = await prisma.clienteInvitacion.findUnique({
    where: { token },
    select: {
      id: true,
      clienteId: true,
      logisticaId: true,
      usadoAt: true,
      cliente: {
        select: {
          nombre: true,
          portalUsers: { select: { id: true }, take: 1 },
        },
      },
    },
  });
  if (!inv || inv.usadoAt) {
    return { error: "Link ya utilizado" };
  }

  const email = portalUserEmail(inv.clienteId);
  if (inv.cliente.portalUsers.length > 0) {
    return { error: "Esta tienda ya tiene acceso al portal" };
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: "Esta tienda ya tiene acceso al portal" };

  const hash = await bcrypt.hash(password, 10);

  await prisma.$transaction(async (tx) => {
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
      data: { usadoAt: new Date(), userId: created.id },
    });
  });

  revalidatePath("/admin/inicio");
  revalidatePath("/admin/clientes");

  redirect(
    `/invitar/listo?usuario=${encodeURIComponent(inv.cliente.nombre)}`,
  );
}
