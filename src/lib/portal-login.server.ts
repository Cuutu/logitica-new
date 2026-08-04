import "server-only";

import { prisma } from "@/lib/prisma";

const userInclude = {
  chofer: { include: { logistica: true } },
  cliente: { include: { logistica: true } },
  logistica: true,
} as const;

function normalizeLoginKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export async function findUserByLoginIdentifier(identifier: string) {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    const byEmail = await prisma.user.findUnique({
      where: { email },
      include: userInclude,
    });
    if (byEmail) return byEmail;

    // Emails viejos guardados con mayúsculas
    const insensitive = await prisma.user.findMany({
      where: { email: { equals: trimmed, mode: "insensitive" } },
      include: userInclude,
      take: 2,
    });
    return insensitive.length === 1 ? insensitive[0] : null;
  }

  const key = normalizeLoginKey(trimmed);

  const portalMatches = await prisma.user.findMany({
    where: {
      rol: "CLIENTE",
      nombre: { equals: trimmed, mode: "insensitive" },
    },
    include: userInclude,
    take: 5,
  });

  const portalExact = portalMatches.filter(
    (u) => normalizeLoginKey(u.nombre) === key,
  );
  if (portalExact.length === 1) return portalExact[0];
  if (portalExact.length > 1) return null;

  const staffMatches = await prisma.user.findMany({
    where: {
      rol: { in: ["SUPERADMIN", "ADMIN", "SUPERVISOR", "CHOFER"] },
      nombre: { equals: trimmed, mode: "insensitive" },
    },
    include: userInclude,
    take: 5,
  });

  const staffExact = staffMatches.filter(
    (u) => normalizeLoginKey(u.nombre) === key,
  );
  if (staffExact.length !== 1) return null;
  return staffExact[0];
}
