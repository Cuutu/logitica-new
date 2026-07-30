import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { KpiDelta } from "@/lib/informes/types";

type Tone = "neutral" | "green" | "red" | "primary";

const toneStyles: Record<
  Tone,
  { icon: string; value: string; ring: string; bg: string }
> = {
  neutral: {
    icon: "bg-muted text-muted-foreground",
    value: "text-foreground",
    ring: "group-hover:ring-border",
    bg: "group-hover:bg-muted/30",
  },
  green: {
    icon: "bg-primary/12 text-primary",
    value: "text-primary",
    ring: "group-hover:ring-primary/20",
    bg: "group-hover:bg-primary/[0.03]",
  },
  red: {
    icon: "bg-red-950/50 text-red-300/80",
    value: "text-red-300/90",
    ring: "group-hover:ring-red-900/40",
    bg: "group-hover:bg-red-950/20",
  },
  primary: {
    icon: "bg-primary/12 text-primary",
    value: "text-foreground",
    ring: "group-hover:ring-primary/20",
    bg: "group-hover:bg-primary/[0.03]",
  },
};

function pluralize(n: number, singular: string, plural: string) {
  return Math.abs(n) === 1 ? singular : plural;
}

/**
 * Semántica de color:
 * - good = mejora (verde)
 * - bad = empeora (rojo tenue)
 * - flat = neutro
 *
 * Con `invert` (fallidos): subir = bad, bajar = good.
 */
export function formatKpiDelta(
  delta: KpiDelta,
  opts: {
    unitSingular: string;
    unitPlural: string;
    invert?: boolean;
    asRate?: boolean;
  },
): { text: string; tone: "good" | "bad" | "flat" } {
  const { abs, pct, previous, comparable } = delta;

  if (abs === 0) {
    return { text: "Sin cambios", tone: "flat" };
  }

  if (!comparable || previous === 0) {
    return {
      text: opts.asRate
        ? "Sin datos comparables"
        : "Sin datos del período anterior",
      tone: "flat",
    };
  }

  const arrow = abs > 0 ? "↑" : "↓";
  const increased = abs > 0;
  const tone: "good" | "bad" = opts.invert
    ? increased
      ? "bad"
      : "good"
    : increased
      ? "good"
      : "bad";

  if (opts.asRate) {
    return {
      text: `${arrow} ${Math.abs(abs)} pp vs. período anterior`,
      tone,
    };
  }

  if (pct === null) {
    const n = Math.abs(abs);
    return {
      text: `${arrow} ${n} ${pluralize(n, opts.unitSingular, opts.unitPlural)}`,
      tone,
    };
  }

  return {
    text: `${arrow} ${Math.abs(pct)}% vs. período anterior`,
    tone,
  };
}

function intentosHint(entregados: number, intentos: number) {
  if (intentos === 0) return "Sin intentos en el período";
  const e =
    entregados === 1 ? "1 entregado" : `${entregados} entregados`;
  const i = intentos === 1 ? "1 intento" : `${intentos} intentos`;
  return `${e} de ${i}`;
}

export function InformesKpiCard({
  label,
  value,
  href,
  icon: Icon,
  tone = "neutral",
  delta,
  deltaOpts,
  entregados,
  intentos,
}: {
  label: string;
  value: number | string;
  href: string;
  icon: LucideIcon;
  tone?: Tone;
  delta: KpiDelta;
  deltaOpts: {
    unitSingular: string;
    unitPlural: string;
    invert?: boolean;
    asRate?: boolean;
  };
  entregados?: number;
  intentos?: number;
}) {
  const s = toneStyles[tone];
  const formatted = formatKpiDelta(delta, deltaOpts);
  const hint =
    entregados !== undefined && intentos !== undefined
      ? intentosHint(entregados, intentos)
      : null;

  return (
    <Link
      href={href}
      className={cn(
        "interactive group surface-card flex h-[120px] flex-col justify-between p-3.5 ring-1 ring-transparent transition-colors sm:h-[132px] sm:p-4",
        s.ring,
        s.bg,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </span>
        <div
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            s.icon,
          )}
        >
          <Icon className="size-4" aria-hidden />
        </div>
      </div>

      <div className="min-w-0">
        <p
          className={cn(
            "text-2xl font-bold tabular-nums tracking-tight sm:text-[1.65rem]",
            s.value,
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {hint}
          </p>
        ) : null}
        <p
          className={cn(
            "mt-1 text-[11px] font-medium",
            formatted.tone === "good" && "text-emerald-400/90",
            formatted.tone === "bad" && "text-red-300/75",
            formatted.tone === "flat" && "text-muted-foreground",
          )}
        >
          {formatted.text}
        </p>
      </div>
    </Link>
  );
}
