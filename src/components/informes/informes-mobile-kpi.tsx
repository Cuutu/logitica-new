import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "green" | "red" | "primary";

const toneStyles: Record<
  Tone,
  { icon: string; value: string }
> = {
  neutral: {
    icon: "bg-muted text-muted-foreground",
    value: "text-foreground",
  },
  green: {
    icon: "bg-primary/12 text-primary",
    value: "text-primary",
  },
  red: {
    icon: "bg-red-950/50 text-red-300/80",
    value: "text-red-300/90",
  },
  primary: {
    icon: "bg-primary/12 text-primary",
    value: "text-foreground",
  },
};

/** KPI compactas solo para Informes mobile. No afecta desktop ni otras pantallas. */
export function InformesMobileKpiCard({
  label,
  value,
  href,
  icon: Icon,
  tone = "neutral",
  hint,
}: {
  label: string;
  value: number | string;
  href: string;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
}) {
  const s = toneStyles[tone];

  return (
    <Link
      href={href}
      className="surface-card flex h-[104px] flex-col justify-between p-3 ring-1 ring-transparent transition-colors active:bg-muted/20"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </span>
        <div
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg",
            s.icon,
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </div>
      </div>
      <div className="min-w-0">
        <p
          className={cn(
            "text-[1.65rem] font-bold leading-none tabular-nums tracking-tight",
            s.value,
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            {hint}
          </p>
        ) : (
          <span className="mt-1 block h-[15px]" aria-hidden />
        )}
      </div>
    </Link>
  );
}

export function intentosHintCompact(entregados: number, intentos: number) {
  if (intentos === 0) return "Sin intentos";
  const i = intentos === 1 ? "1 intento" : `${intentos} intentos`;
  return `${entregados} de ${i}`;
}
