import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChecklistPaso } from "@/lib/onboarding/checklist";
import { CHECKLIST_CERRADO_COOKIE } from "@/lib/onboarding/checklist-tareas";
import { CerrarChecklistButton } from "@/components/acceso/cerrar-checklist-button";

export async function InicioOnboardingChecklist({
  porcentaje,
  completo,
  pasos,
  guiaActualHref,
}: {
  porcentaje: number;
  completo: boolean;
  pasos: ChecklistPaso[];
  guiaActualHref: string | null;
}) {
  if (completo) return null;

  const jar = await cookies();
  if (jar.get(CHECKLIST_CERRADO_COOKIE)?.value === "1") return null;

  const hechas = pasos.filter((p) => p.done).length;

  return (
    <section
      className="rounded-2xl border border-[#05ba75]/25 bg-gradient-to-br from-[#05ba75]/08 to-transparent p-4 sm:p-5"
      aria-labelledby="checklist-activacion"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="checklist-activacion"
            className="text-sm font-semibold tracking-tight"
          >
            Primeros pasos
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {hechas} de {pasos.length} listas · {porcentaje}%
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {guiaActualHref ? (
            <Link
              href={guiaActualHref}
              className="text-xs font-medium text-[#05ba75] hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Ver guía rápida
            </Link>
          ) : null}
          <CerrarChecklistButton />
        </div>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
        aria-label="Avance de primeros pasos"
      >
        <div
          className="h-full rounded-full bg-[#05ba75] transition-[width]"
          style={{ width: `${porcentaje}%` }}
        />
      </div>

      <ol className="mt-4 space-y-1.5">
        {pasos.map((paso) => (
          <li key={paso.id}>
            <Link
              href={paso.href}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-[#05ba75]/10",
                paso.current && "bg-[#05ba75]/10",
              )}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border",
                  paso.done
                    ? "border-[#05ba75] bg-[#05ba75] text-white"
                    : paso.current
                      ? "border-[#05ba75]"
                      : "border-muted-foreground/30",
                )}
                aria-hidden
              >
                {paso.done ? <Check className="size-3" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block",
                    paso.done && "text-muted-foreground line-through",
                    paso.current && "font-medium",
                  )}
                >
                  {paso.label}
                  <span className="sr-only">
                    {paso.done ? " (hecho)" : " (pendiente)"}
                  </span>
                </span>
                {paso.current ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {paso.detalle}
                  </span>
                ) : null}
              </span>
              {!paso.done ? (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 text-xs font-medium",
                    paso.current
                      ? "text-[#05ba75]"
                      : "text-muted-foreground group-hover:text-[#05ba75]",
                  )}
                >
                  {paso.cta}
                  <ArrowRight className="size-3.5" aria-hidden />
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
