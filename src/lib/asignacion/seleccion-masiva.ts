/**
 * Acciones masivas del listado de Envíos: qué se puede hacer con la selección
 * y, si una acción no aplica, por qué (texto para el operador).
 */
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";

export type FilaSeleccion = { estado: EstadoEnvio; tieneRuta: boolean };

export function esAsignableEnLote(r: FilaSeleccion): boolean {
  return (r.estado === "PENDIENTE" || r.estado === "REPROGRAMADO") && !r.tieneRuta;
}

export function esReasignableEnLote(r: FilaSeleccion): boolean {
  return r.estado === "ASIGNADO" && r.tieneRuta;
}

export function esReprogramableEnLote(r: FilaSeleccion): boolean {
  return r.estado === "FALLIDO" || r.estado === "REPROGRAMADO";
}

export function esSeleccionableEnLote(r: FilaSeleccion): boolean {
  return esAsignableEnLote(r) || esReasignableEnLote(r) || esReprogramableEnLote(r);
}

export type AccionLote = {
  visible: boolean;
  habilitada: boolean;
  motivo: string | null;
};

export type AnalisisSeleccion = {
  total: number;
  /** "2 No asignado · 1 Fallido" */
  resumen: string;
  asignar: AccionLote & { modo: "asignar" | "reasignar" };
  reprogramar: AccionLote;
  /** Asignación automática por territorios (solo sin chofer). */
  auto: boolean;
  /** Explicación cuando ninguna acción aplica a toda la selección. */
  ayuda: string | null;
};

function contarPorEstado(rows: FilaSeleccion[]): Map<EstadoEnvio, number> {
  const m = new Map<EstadoEnvio, number>();
  for (const r of rows) m.set(r.estado, (m.get(r.estado) ?? 0) + 1);
  return m;
}

function describirConteo(m: Map<EstadoEnvio, number>): string {
  return [...m.entries()]
    .map(([estado, n]) => `${n} ${ESTADO_ENVIO_LABELS[estado]}`)
    .join(" · ");
}

function sobrantes(
  rows: FilaSeleccion[],
  cumple: (r: FilaSeleccion) => boolean,
): string {
  return describirConteo(contarPorEstado(rows.filter((r) => !cumple(r))));
}

const OCULTA: AccionLote = { visible: false, habilitada: false, motivo: null };

export function analizarSeleccion(rows: FilaSeleccion[]): AnalisisSeleccion {
  const total = rows.length;
  const resumen = describirConteo(contarPorEstado(rows));

  if (total === 0) {
    return {
      total,
      resumen,
      asignar: { ...OCULTA, modo: "asignar" },
      reprogramar: OCULTA,
      auto: false,
      ayuda: null,
    };
  }

  const algunAsignable = rows.some(esAsignableEnLote);
  const algunReasignable = rows.some(esReasignableEnLote);
  const todosAsignables = rows.every(esAsignableEnLote);
  const todosReasignables = rows.every(esReasignableEnLote);
  const algunReprogramable = rows.some(esReprogramableEnLote);
  const todosReprogramables = rows.every(esReprogramableEnLote);

  const asignarHabilitada = todosAsignables || todosReasignables;
  let asignarMotivo: string | null = null;
  if (!asignarHabilitada && (algunAsignable || algunReasignable)) {
    if (algunAsignable && algunReasignable) {
      asignarMotivo =
        "Para asignar no se pueden mezclar envíos que ya tienen chofer con envíos sin chofer.";
    } else if (algunReasignable) {
      asignarMotivo = `Para reasignar, dejá solo envíos Asignados: sacá ${sobrantes(rows, esReasignableEnLote)}.`;
    } else {
      asignarMotivo = `Para asignar, dejá solo envíos sin chofer (No asignado o Reprogramado): sacá ${sobrantes(rows, esAsignableEnLote)}.`;
    }
  }

  const reprogramarMotivo =
    algunReprogramable && !todosReprogramables
      ? `Para reprogramar, dejá solo Fallidos o Reprogramados: sacá ${sobrantes(rows, esReprogramableEnLote)}.`
      : null;

  const algunaHabilitada = asignarHabilitada || todosReprogramables;

  // Si alguna acción aplica, no mostramos botones deshabilitados de otras
  // (evita ruido); si ninguna aplica, mostramos todas con su motivo.
  const asignar = {
    modo: todosReasignables ? ("reasignar" as const) : ("asignar" as const),
    visible:
      asignarHabilitada ||
      (!algunaHabilitada && (algunAsignable || algunReasignable)),
    habilitada: asignarHabilitada,
    motivo: asignarHabilitada ? null : asignarMotivo,
  };

  const reprogramar: AccionLote = {
    visible: todosReprogramables || (!algunaHabilitada && algunReprogramable),
    habilitada: todosReprogramables,
    motivo: todosReprogramables ? null : reprogramarMotivo,
  };

  const motivos = [
    asignar.visible ? asignar.motivo : null,
    reprogramar.visible ? reprogramar.motivo : null,
  ].filter((m): m is string => !!m);

  return {
    total,
    resumen,
    asignar,
    reprogramar,
    auto: todosAsignables,
    ayuda: algunaHabilitada ? null : motivos.join(" ") || null,
  };
}
