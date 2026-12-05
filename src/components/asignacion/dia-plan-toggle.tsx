"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { diaPlanEtiqueta, type DiaPlan } from "@/lib/asignacion/dia-plan";

const DIAS: DiaPlan[] = ["hoy", "manana"];

const GROUP_CLASS =
  "inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border/70 bg-muted/40 p-0.5";

function itemClass(active: boolean) {
  return cn(
    "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
    active
      ? "bg-background font-medium text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground",
  );
}

/** Selector Hoy / Mañana controlado (diálogos de asignación). */
export function DiaPlanToggle({
  value,
  onChange,
  disabled,
  className,
}: {
  value: DiaPlan;
  onChange: (dia: DiaPlan) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="¿Para qué día?"
      className={cn(GROUP_CLASS, className)}
    >
      {DIAS.map((dia) => (
        <button
          key={dia}
          type="button"
          role="radio"
          aria-checked={value === dia}
          disabled={disabled}
          onClick={() => onChange(dia)}
          className={cn(itemClass(value === dia), disabled && "opacity-60")}
        >
          {dia === "manana" ? (
            <CalendarDays className="size-3.5" aria-hidden />
          ) : null}
          {diaPlanEtiqueta(dia)}
        </button>
      ))}
    </div>
  );
}

/** Selector Hoy / Mañana por URL (`?dia=manana`), para páginas. */
export function DiaPlanLinks({
  dia,
  hrefs,
  labels,
  className,
}: {
  dia: DiaPlan;
  hrefs: Record<DiaPlan, string>;
  /** Calculadas en el server (evita diferencias de hora con el cliente). */
  labels: Record<DiaPlan, string>;
  className?: string;
}) {
  return (
    <nav aria-label="Día" className={cn(GROUP_CLASS, className)}>
      {DIAS.map((d) => (
        <Link
          key={d}
          href={hrefs[d]}
          aria-current={d === dia ? "page" : undefined}
          className={itemClass(d === dia)}
          scroll={false}
        >
          {d === "manana" ? (
            <CalendarDays className="size-3.5" aria-hidden />
          ) : null}
          {labels[d]}
        </Link>
      ))}
    </nav>
  );
}
