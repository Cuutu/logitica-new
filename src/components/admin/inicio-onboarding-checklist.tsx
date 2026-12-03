import Link from "next/link";
import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChecklistPaso } from "@/lib/onboarding/checklist";

export function InicioOnboardingChecklist({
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

  const actual = pasos.find((p) => p.current);

  return (
    <section className="rounded-2xl border border-[#05ba75]/25 bg-gradient-to-br from-[#05ba75]/08 to-transparent p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Activá tu operación
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {porcentaje}% · próximo paso:{" "}
            <span className="text-foreground">{actual?.label ?? "—"}</span>
          </p>
        </div>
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
      </div>

      <ol className="mt-4 space-y-2">
        {pasos.map((paso) => (
          <li
            key={paso.id}
            className={cn(
              "flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm",
              paso.current && "bg-[#05ba75]/10",
            )}
          >
            {paso.done ? (
              <Check className="size-4 shrink-0 text-[#05ba75]" aria-hidden />
            ) : (
              <Circle
                className={cn(
                  "size-4 shrink-0",
                  paso.current ? "text-[#05ba75]" : "text-muted-foreground/40",
                )}
                aria-hidden
              />
            )}
            <span
              className={cn(
                "flex-1",
                paso.done && "text-muted-foreground line-through",
                paso.current && "font-medium",
              )}
            >
              {paso.label}
            </span>
            {paso.current && paso.panelHref ? (
              <Link
                href={paso.panelHref}
                className="text-xs font-medium text-[#05ba75] hover:underline"
              >
                Ir
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
