/**
 * Estado de una ruta tal como lo ve el operador (lógica pura, usable en client).
 * Antes todo lo que no era EN_CURSO se mostraba "Finalizada", incluso las
 * rutas PLANIFICADA (creadas para hoy o mañana que todavía no salieron).
 */
import type { EstadoRuta } from "@/generated/prisma/client";

export const ESTADO_RUTA_LABEL: Record<EstadoRuta, string> = {
  PLANIFICADA: "Planificada",
  EN_CURSO: "En curso",
  FINALIZADA: "Finalizada",
};

/** Clases de "pill" (fondo + texto) por estado, legibles en claro y oscuro. */
export const ESTADO_RUTA_PILL_CLASS: Record<EstadoRuta, string> = {
  PLANIFICADA: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  EN_CURSO: "bg-primary/10 text-primary",
  FINALIZADA: "bg-muted text-muted-foreground",
};

/** Una ruta con `finishedAt` está cerrada aunque el enum no se haya actualizado. */
export function estadoRutaReal(ruta: {
  estado: EstadoRuta;
  finishedAt?: Date | null;
}): EstadoRuta {
  if (ruta.finishedAt) return "FINALIZADA";
  return ruta.estado;
}

export function estadoRutaLabel(estado: EstadoRuta): string {
  return ESTADO_RUTA_LABEL[estado];
}

/**
 * Estado resumido de las rutas de un chofer en un día.
 * `enCurso` = alguna ruta ya salió (startedAt o paradas en marcha/cerradas).
 */
export function estadoRutasChofer(input: {
  enCurso: boolean;
  rutas: { estado: EstadoRuta }[];
}): EstadoRuta | null {
  if (input.rutas.length === 0) return null;
  if (input.enCurso || input.rutas.some((r) => r.estado === "EN_CURSO")) {
    return "EN_CURSO";
  }
  if (input.rutas.some((r) => r.estado === "PLANIFICADA")) {
    return "PLANIFICADA";
  }
  return "FINALIZADA";
}

export type AccionesRuta = {
  /** Agregar/quitar paradas, cambiar chofer o fecha. */
  editar: boolean;
  optimizar: boolean;
  /** Cerrar la ruta: solo tiene sentido si ya salió. */
  finalizar: boolean;
};

export function accionesRuta(estado: EstadoRuta): AccionesRuta {
  const abierta = estado === "PLANIFICADA" || estado === "EN_CURSO";
  return {
    editar: abierta,
    optimizar: abierta,
    finalizar: estado === "EN_CURSO",
  };
}
