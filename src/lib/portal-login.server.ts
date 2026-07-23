import "server-only";

import { prisma } from "@/lib/prisma";

export async function findUserByLoginIdentifier(identifier: string) {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    return prisma.user.findUnique({
      where: { email: trimmed.toLowerCase() },
      include: {
        chofer: true,
        cliente: { include: { logistica: true } },
        logistica: true,
      },
    });
  }

  const portalMatches = await prisma.user.findMany({
    where: {
      rol: "CLIENTE",
      nombre: { equals: trimmed, mode: "insensitive" },
    },
    include: {
      chofer: true,
      cliente: { include: { logistica: true } },
      logistica: true,
    },
    take: 2,
  });

  if (portalMatches.length === 1) return portalMatches[0];
  if (portalMatches.length > 1) return null;

  const staffMatches = await prisma.user.findMany({
    where: {
      rol: { in: ["SUPERADMIN", "ADMIN", "SUPERVISOR", "CHOFER"] },
      nombre: { equals: trimmed, mode: "insensitive" },
    },
    include: {
      chofer: true,
      cliente: { include: { logistica: true } },
      logistica: true,
    },
    take: 2,
  });

  if (staffMatches.length !== 1) return null;
  return staffMatches[0];
}
