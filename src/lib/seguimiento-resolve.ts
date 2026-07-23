import { prisma } from "@/lib/prisma";
import { parseTrackingInput } from "@/lib/seguimiento-parse";

/** Resuelve código completo, case-insensitive, o sufijo corto (últimos 6–12). */
export async function resolveEnvioCodigo(raw: string): Promise<string | null> {
  const token = parseTrackingInput(raw);
  if (!token) return null;

  const exact = await prisma.envio.findFirst({
    where: { codigo: { equals: token, mode: "insensitive" } },
    select: { codigo: true },
  });
  if (exact) return exact.codigo;

  if (token.length >= 6 && token.length <= 12) {
    const matches = await prisma.envio.findMany({
      where: { codigo: { endsWith: token, mode: "insensitive" } },
      select: { codigo: true },
      orderBy: { createdAt: "desc" },
      take: 2,
    });
    if (matches.length === 1) return matches[0]!.codigo;
  }

  return null;
}
