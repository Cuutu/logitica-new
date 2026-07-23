import { prisma } from "@/lib/prisma";
import { envioWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";

export type PortalCargaHoy = {
  clienteId: string;
  clienteNombre: string;
  count: number;
};

/** Envíos cargados hoy desde el portal del cliente, agrupados por tienda. */
export async function getPortalCargasHoy(
  logisticaId: string,
): Promise<PortalCargaHoy[]> {
  const rows = await prisma.envio.groupBy({
    by: ["clienteId"],
    where: {
      ...envioWhereLogistica(logisticaId),
      origen: "PORTAL",
      createdAt: todayRange(),
    },
    _count: { _all: true },
  });

  if (rows.length === 0) return [];

  const clientes = await prisma.cliente.findMany({
    where: { id: { in: rows.map((r) => r.clienteId) } },
    select: { id: true, nombre: true },
  });
  const nombreById = new Map(clientes.map((c) => [c.id, c.nombre]));

  return rows
    .map((r) => ({
      clienteId: r.clienteId,
      clienteNombre: nombreById.get(r.clienteId) ?? "Cliente",
      count: r._count._all,
    }))
    .sort((a, b) => b.count - a.count || a.clienteNombre.localeCompare(b.clienteNombre, "es"));
}
