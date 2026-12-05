import type { EstadoRuta } from "@/generated/prisma/client";

/** Estado de las rutas de hoy de un chofer, para mostrar a la tienda. */
export type EstadoRutasChofer = "EN_CAMINO" | "PLANIFICADA" | "FINALIZADA";

export const ESTADO_RUTAS_CHOFER_LABEL: Record<EstadoRutasChofer, string> = {
  EN_CAMINO: "En camino",
  PLANIFICADA: "Planificada",
  FINALIZADA: "Finalizada",
};

/**
 * Una ruta en curso manda; si no, alguna planificada (todavía no salió);
 * solo si todas terminaron es "Finalizada".
 */
export function estadoRutasChofer(
  rutas: { estado: EstadoRuta }[],
): EstadoRutasChofer {
  if (rutas.some((r) => r.estado === "EN_CURSO")) return "EN_CAMINO";
  if (rutas.some((r) => r.estado === "PLANIFICADA")) return "PLANIFICADA";
  return "FINALIZADA";
}

/** Orden en la lista: primero lo que está andando. */
export const ESTADO_RUTAS_ORDEN: Record<EstadoRutasChofer, number> = {
  EN_CAMINO: 0,
  PLANIFICADA: 1,
  FINALIZADA: 2,
};
