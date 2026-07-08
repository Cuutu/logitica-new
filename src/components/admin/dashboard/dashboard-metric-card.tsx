import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "amber" | "green" | "red" | "primary";

const toneStyles: Record<
  Tone,
  { icon: string; value: string; ring: string; bg: string }
> = {
  neutral: {
    icon: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    value: "text-slate-900 dark:text-slate-100",
    ring: "group-hover:ring-slate-200 dark:group-hover:ring-slate-700",
    bg: "group-hover:bg-slate-50/80 dark:group-hover:bg-slate-800/40",
  },
  amber: {
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    value: "text-amber-800 dark:text-amber-200",
    ring: "group-hover:ring-amber-200 dark:group-hover:ring-amber-800",
    bg: "group-hover:bg-amber-50/50 dark:group-hover:bg-amber-950/30",
  },
  green: {
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    value: "text-emerald-800 dark:text-emerald-200",
    ring: "group-hover:ring-emerald-200 dark:group-hover:ring-emerald-800",
    bg: "group-hover:bg-emerald-50/50 dark:group-hover:bg-emerald-950/30",
  },
  red: {
    icon: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    value: "text-red-800 dark:text-red-200",
    ring: "group-hover:ring-red-200 dark:group-hover:ring-red-800",
    bg: "group-hover:bg-red-50/50 dark:group-hover:bg-red-950/30",
  },
  primary: {
    icon: "bg-primary/10 text-primary",
    value: "text-foreground",
    ring: "group-hover:ring-primary/25",
    bg: "group-hover:bg-primary/5",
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
        "interactive group surface-card block p-4 ring-1 ring-transparent transition-all duration-200 hover:shadow-md sm:p-5",
        s.ring,
        s.bg,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <p
            className={cn(
              "mt-1.5 text-3xl font-bold tabular-nums tracking-tight",
              s.value,
            )}
          >
            {value}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          )}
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
