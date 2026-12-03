import "server-only";

import { getOnboardingThresholds } from "@/lib/onboarding/config";
import { deriveOnboarding } from "@/lib/onboarding/derive";
import { gatherOnboardingSignals } from "@/lib/onboarding/signals";
import {
  ESTADOS_PIPELINE,
  ESTADO_ONBOARDING_LABELS,
  type EstadoPipeline,
} from "@/lib/onboarding/states";
import type { GuiaKitSlug } from "@/lib/onboarding/kit";

export type ChecklistPaso = {
  id: EstadoPipeline;
  label: string;
  done: boolean;
  current: boolean;
  guiaSlug: GuiaKitSlug | null;
  guiaHref: string | null;
  panelHref: string | null;
};

const PANEL_POR_HITO: Partial<Record<EstadoPipeline, string>> = {
  CUENTA_CREADA: "/login",
  ACCESO_ACTIVADO: "/admin/inicio",
  CONFIGURACION_INICIADA: "/admin/clientes",
  PRIMER_PAQUETE_CARGADO: "/admin/envios",
  PRIMERA_RUTA_DESPACHADA: "/admin/asignacion",
  PRIMERA_ENTREGA_COMPLETADA: "/admin/inicio",
  CLIENTE_ACTIVO: "/admin/inicio",
};

const GUIA_POR_HITO: Partial<Record<EstadoPipeline, GuiaKitSlug>> = {
  CUENTA_CREADA: "primer-ingreso",
  ACCESO_ACTIVADO: "primer-ingreso",
  CONFIGURACION_INICIADA: "cargar-envios",
  PRIMER_PAQUETE_CARGADO: "cargar-envios",
  PRIMERA_RUTA_DESPACHADA: "chofer-y-ruta",
  PRIMERA_ENTREGA_COMPLETADA: "despues-primera-entrega",
  CLIENTE_ACTIVO: "despues-primera-entrega",
};

export async function getAdminOnboardingChecklist(logisticaId: string): Promise<{
  completo: boolean;
  porcentaje: number;
  hito: EstadoPipeline;
  pasoActual: EstadoPipeline | null;
  pasos: ChecklistPaso[];
  guiaActualHref: string | null;
} | null> {
  const signals = await gatherOnboardingSignals(logisticaId);
  if (!signals) return null;

  const derived = deriveOnboarding(signals, getOnboardingThresholds());
  const rank = ESTADOS_PIPELINE.indexOf(derived.hitoAlcanzado);
  const completo = derived.hitoAlcanzado === "CLIENTE_ACTIVO";
  const pendingIndex = completo ? -1 : Math.min(rank + 1, ESTADOS_PIPELINE.length - 1);

  const pasos: ChecklistPaso[] = ESTADOS_PIPELINE.map((id, i) => {
    const done = i <= rank;
    const current = !completo && i === pendingIndex;
    const guiaSlug = GUIA_POR_HITO[id] ?? null;
    return {
      id,
      label: ESTADO_ONBOARDING_LABELS[id] ?? id,
      done,
      current,
      guiaSlug,
      guiaHref: guiaSlug ? `/ayuda/${guiaSlug}` : null,
      panelHref: PANEL_POR_HITO[id] ?? null,
    };
  });

  const pasoActual = completo ? null : (ESTADOS_PIPELINE[pendingIndex] ?? null);
  const guiaSlug = pasoActual ? GUIA_POR_HITO[pasoActual] ?? null : null;

  return {
    completo,
    porcentaje: derived.porcentajeAvance,
    hito: derived.hitoAlcanzado,
    pasoActual,
    pasos,
    guiaActualHref: guiaSlug ? `/ayuda/${guiaSlug}` : null,
  };
}
