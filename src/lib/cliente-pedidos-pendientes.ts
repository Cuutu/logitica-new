import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Pedidos de las integraciones de la tienda esperando que la tienda los revise
 * y mande a logística (bandeja de /cliente/integraciones).
 * `cache`: layout e inicio lo piden en el mismo request.
 */
export const countPedidosPendientesRevision = cache(async (clienteId: string) => {
  if (!clienteId) return 0;
  return prisma.pedidoIntegracion.count({
    where: { clienteId, estado: "PENDIENTE_REVISION" },
  });
});

/** "Tenés 1 pedido de tu tienda esperando" / "Tenés 3 pedidos …". */
export function textoPedidosEsperando(n: number) {
  return n === 1
    ? "Tenés 1 pedido de tu tienda esperando"
    : `Tenés ${n} pedidos de tu tienda esperando`;
}
