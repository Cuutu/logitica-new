import { prisma } from "@/lib/prisma";
import type { IntegracionLogNivel } from "@/generated/prisma/client";

export async function logIntegracion(input: {
  integracionId: string;
  nivel?: IntegracionLogNivel;
  mensaje: string;
  detalle?: string;
}) {
  await prisma.integracionLog.create({
    data: {
      integracionId: input.integracionId,
      nivel: input.nivel ?? "INFO",
      mensaje: input.mensaje,
      detalle: input.detalle ?? null,
    },
  });
}
