import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "amber" | "green" | "red" | "primary";

const toneStyles: Record<
  Tone,
  { icon: string; value: string; ring: string; bg: string }
> = {
  neutral: {
    icon: "bg-muted text-muted-foreground",
    value: "text-foreground",
    ring: "group-hover:ring-border",
    bg: "group-hover:bg-muted/40",
  },
  amber: {
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    value: "text-amber-800 dark:text-amber-200",
    ring: "group-hover:ring-amber-200/80 dark:group-hover:ring-amber-800",
    bg: "group-hover:bg-amber-50/60 dark:group-hover:bg-amber-950/25",
  },
  green: {
    icon: "bg-primary/12 text-primary",
    value: "text-primary",
    ring: "group-hover:ring-primary/25",
    bg: "group-hover:bg-primary/[0.04]",
  },
  red: {
    icon: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    value: "text-red-800 dark:text-red-200",
    ring: "group-hover:ring-red-200/80 dark:group-hover:ring-red-800",
    bg: "group-hover:bg-red-50/50 dark:group-hover:bg-red-950/25",
  },
  primary: {
    icon: "bg-primary/12 text-primary",
    value: "text-foreground",
    ring: "group-hover:ring-primary/25",
    bg: "group-hover:bg-primary/[0.04]",
  },
};

export function DashboardMetricCard({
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
      className={cn(
        "interactive group surface-card block p-4 ring-1 ring-transparent transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5",
        s.ring,
        s.bg,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </span>
          <p
            className={cn(
              "mt-2 text-3xl font-bold tabular-nums tracking-tight",
              s.value,
            )}
          >
            {value}
          </p>
          {hint ? (
            <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
            s.icon,
          )}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </Link>
  );
}
