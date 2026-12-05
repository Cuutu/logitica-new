import "server-only";

import { prisma } from "@/lib/prisma";
import { gatherOnboardingSignals } from "@/lib/onboarding/signals";
import {
  buildChecklistTareas,
  type ChecklistTarea,
} from "@/lib/onboarding/checklist-tareas";

/** Ítem que muestra el checklist de Inicio (tarea concreta con link). */
export type ChecklistPaso = ChecklistTarea;

/**
 * Checklist de Inicio del admin. Deriva de las mismas señales reales que el
 * onboarding (gatherOnboardingSignals) más las invitaciones de chofer, pero
 * no usa ni modifica el hito/porcentaje del superadmin.
 */
export async function getAdminOnboardingChecklist(logisticaId: string): Promise<{
  completo: boolean;
  porcentaje: number;
  hechas: number;
  total: number;
  pasos: ChecklistPaso[];
  pasoActual: ChecklistPaso | null;
  guiaActualHref: string | null;
} | null> {
  const signals = await gatherOnboardingSignals(logisticaId);
  if (!signals) return null;

  const tieneChofer = Boolean(signals.primerChoferAt);
  const invitaciones = tieneChofer
    ? 0
    : await prisma.choferInvitacion.count({ where: { logisticaId } });

  const checklist = buildChecklistTareas({
    tieneCliente: Boolean(signals.primerClienteComercialAt),
    tieneChoferOInvitacion: tieneChofer || invitaciones > 0,
    tieneEnvios: Boolean(signals.primerPaqueteAt),
    tieneRutaDespachada: Boolean(signals.primeraRutaDespachadaAt),
    tieneEntrega: Boolean(signals.primeraEntregaAt),
  });

  return {
    completo: checklist.completo,
    porcentaje: checklist.porcentaje,
    hechas: checklist.hechas,
    total: checklist.total,
    pasos: checklist.tareas,
    pasoActual: checklist.actual,
    guiaActualHref: checklist.actual?.guiaHref ?? null,
  };
}
