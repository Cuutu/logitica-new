import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function SaPageHeader({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-white/55">{description}</p>
        ) : null}
      </div>
      {children ? (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-end">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function SaKpiCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="sa-surface relative overflow-hidden px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-white/50">{label}</p>
        {Icon ? (
          <Icon className="size-4 shrink-0 text-[#05ba75]/80" aria-hidden />
        ) : null}
      </div>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-[11px] text-white/40">{hint}</p>
      ) : null}
    </div>
  );
}

export function SaEmpty({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
      <p className="font-medium text-white">{title}</p>
      {description ? (
        <p className="text-sm text-white/50">{description}</p>
      ) : null}
      {children}
    </div>
  );
}

/** Portal de menú (sale del árbol dark) — usar en DropdownMenuContent. */
export const SA_MENU_CLASS = "sa-menu min-w-44";

/** Select/input/date nativos con contraste en dark. */
export const SA_FIELD_CLASS =
  "sa-field h-9 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]";
