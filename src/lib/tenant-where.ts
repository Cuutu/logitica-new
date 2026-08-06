import type { Prisma } from "@/generated/prisma/client";

export function envioWhereLogistica(
  logisticaId: string,
): Prisma.EnvioWhereInput {
  return { cliente: { logisticaId } };
}

export function clienteWhereLogistica(
  logisticaId: string,
): Prisma.ClienteWhereInput {
  return { logisticaId };
}

/** Clientes comerciales (excluye internos SISTEMA / PARTICULARES). */
export function clienteWhereComercial(
  logisticaId: string,
): Prisma.ClienteWhereInput {
  return { logisticaId, systemKey: null };
}

export function choferWhereLogistica(
  logisticaId: string,
): Prisma.ChoferWhereInput {
  return { logisticaId };
}

export function rutaWhereLogistica(
  logisticaId: string,
): Prisma.RutaWhereInput {
  return { chofer: { logisticaId } };
}
