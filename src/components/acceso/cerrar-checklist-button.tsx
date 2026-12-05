"use client";

import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import {
  CHECKLIST_CERRADO_COOKIE,
  CHECKLIST_CERRADO_MAX_AGE,
} from "@/lib/onboarding/checklist-tareas";

/** Oculta el checklist de Inicio en este navegador. */
export function CerrarChecklistButton() {
  const router = useRouter();

  function cerrar() {
    document.cookie = `${CHECKLIST_CERRADO_COOKIE}=1; Path=/; Max-Age=${CHECKLIST_CERRADO_MAX_AGE}; SameSite=Lax`;
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={cerrar}
      className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
      aria-label="Ocultar checklist"
      title="Ocultar checklist"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}
