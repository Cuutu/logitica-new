import type { GuiaKitSlug } from "@/lib/onboarding/kit";

/**
 * Checklist del admin: tareas concretas (verbo + destino) derivadas de datos
 * reales. Es solo presentación: no toca la máquina de estados/métricas de
 * onboarding que usa el superadmin (states.ts / derive.ts).
 */

export type ChecklistTareaId =
  | "cliente"
  | "chofer"
  | "envios"
  | "ruta"
  | "entrega";

export type ChecklistTarea = {
  id: ChecklistTareaId;
  label: string;
  /** Qué hacer, en una línea. */
  detalle: string;
  done: boolean;
  /** Primera tarea pendiente. */
  current: boolean;
  href: string;
  cta: string;
  guiaSlug: GuiaKitSlug | null;
  guiaHref: string | null;
};

/** Señales mínimas para marcar cada tarea. */
export type ChecklistSenales = {
  tieneCliente: boolean;
  /** Hay al menos un chofer o se generó alguna invitación de chofer. */
  tieneChoferOInvitacion: boolean;
  tieneEnvios: boolean;
  tieneRutaDespachada: boolean;
  tieneEntrega: boolean;
};

type TareaDef = Omit<ChecklistTarea, "done" | "current" | "guiaHref"> & {
  senal: keyof ChecklistSenales;
};

export const CHECKLIST_TAREAS: readonly TareaDef[] = [
  {
    id: "cliente",
    label: "Creá tu primer cliente",
    detalle: "La tienda o empresa a la que le hacés los envíos.",
    href: "/admin/clientes",
    cta: "Ir a Clientes",
    guiaSlug: "cargar-envios",
    senal: "tieneCliente",
  },
  {
    id: "chofer",
    label: "Invitá a tu primer chofer",
    detalle: "Le mandás un link por WhatsApp y él crea su acceso.",
    href: "/admin/choferes",
    cta: "Ir a Choferes",
    guiaSlug: "chofer-y-ruta",
    senal: "tieneChoferOInvitacion",
  },
  {
    id: "envios",
    label: "Cargá tus primeros envíos",
    detalle: "De a uno o importando un Excel/CSV.",
    href: "/admin/envios",
    cta: "Ir a Envíos",
    guiaSlug: "cargar-envios",
    senal: "tieneEnvios",
  },
  {
    id: "ruta",
    label: "Asigná y despachá una ruta",
    detalle: "Asigná los envíos a un chofer para que salga a repartir.",
    href: "/admin/asignacion",
    cta: "Ir a Asignación",
    guiaSlug: "chofer-y-ruta",
    senal: "tieneRutaDespachada",
  },
  {
    id: "entrega",
    label: "Completá la primera entrega",
    detalle: "El chofer marca la entrega desde la app; seguila en vivo.",
    href: "/admin/en-vivo",
    cta: "Ver en vivo",
    guiaSlug: "despues-primera-entrega",
    senal: "tieneEntrega",
  },
];

export function buildChecklistTareas(senales: ChecklistSenales): {
  tareas: ChecklistTarea[];
  completo: boolean;
  porcentaje: number;
  hechas: number;
  total: number;
  actual: ChecklistTarea | null;
} {
  const base = CHECKLIST_TAREAS.map((def) => ({
    def,
    done: Boolean(senales[def.senal]),
  }));
  const currentIndex = base.findIndex((t) => !t.done);

  const tareas: ChecklistTarea[] = base.map(({ def, done }, i) => ({
    id: def.id,
    label: def.label,
    detalle: def.detalle,
    href: def.href,
    cta: def.cta,
    guiaSlug: def.guiaSlug,
    guiaHref: def.guiaSlug ? `/ayuda/${def.guiaSlug}` : null,
    done,
    current: i === currentIndex,
  }));

  const total = tareas.length;
  const hechas = tareas.filter((t) => t.done).length;

  return {
    tareas,
    completo: hechas === total,
    porcentaje: total ? Math.round((hechas / total) * 100) : 100,
    hechas,
    total,
    actual: currentIndex >= 0 ? tareas[currentIndex]! : null,
  };
}

/** Cookie para ocultar el checklist en este navegador (botón "Cerrar"). */
export const CHECKLIST_CERRADO_COOKIE = "tukit_checklist_oculto";
export const CHECKLIST_CERRADO_MAX_AGE = 60 * 60 * 24 * 365;
