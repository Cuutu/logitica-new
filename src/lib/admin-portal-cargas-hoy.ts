import { prisma } from "@/lib/prisma";
import { envioWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";

export type PortalCargaHoy = {
  clienteId: string;
  clienteNombre: string;
  logoUrl: string | null;
  /** Envíos cargados hoy desde el portal. */
  cargados: number;
  /** De esos, aún sin asignar a ruta. */
  pendientes: number;
};

/** Tiendas que cargaron hoy por portal + cuántos faltan asignar. */
export async function getPortalCargasHoy(
  logisticaId: string,
): Promise<PortalCargaHoy[]> {
  const scope = envioWhereLogistica(logisticaId);
  const today = todayRange();
  const portalHoy = {
    ...scope,
    origen: "PORTAL" as const,
    createdAt: today,
  };

  const [cargadosRows, pendientesRows] = await Promise.all([
    prisma.envio.groupBy({
      by: ["clienteId"],
      where: portalHoy,
      _count: { _all: true },
    }),
    prisma.envio.groupBy({
      by: ["clienteId"],
      where: {
        ...portalHoy,
        rutaId: null,
        estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
      },
      _count: { _all: true },
    }),
  ]);

  if (cargadosRows.length === 0) return [];

  const pendientesById = new Map(
    pendientesRows.map((r) => [r.clienteId, r._count._all]),
  );

  const clientes = await prisma.cliente.findMany({
    where: { id: { in: cargadosRows.map((r) => r.clienteId) } },
    select: { id: true, nombre: true, logoUrl: true },
  });
  const clienteById = new Map(clientes.map((c) => [c.id, c]));

  return cargadosRows
    .map((r) => {
      const cliente = clienteById.get(r.clienteId);
      return {
        clienteId: r.clienteId,
        clienteNombre: cliente?.nombre ?? "Cliente",
        logoUrl: cliente?.logoUrl ?? null,
        cargados: r._count._all,
        pendientes: pendientesById.get(r.clienteId) ?? 0,
      };
    })
    .sort(
      (a, b) =>
        b.pendientes - a.pendientes ||
        b.cargados - a.cargados ||
        a.clienteNombre.localeCompare(b.clienteNombre, "es"),
    );
}
