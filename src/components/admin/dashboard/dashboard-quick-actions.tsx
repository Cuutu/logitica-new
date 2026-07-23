import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Action = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  primary?: boolean;
};

export function DashboardQuickActions({ actions }: { actions: Action[] }) {
  return (
    <section>
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Acciones rápidas
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className={cn(
                "interactive surface-card flex min-h-[76px] items-start gap-3 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                action.primary &&
                  "border-primary/25 bg-primary/[0.05] ring-1 ring-primary/15",
              )}
            >
              <div
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  action.primary
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                    : "bg-muted text-foreground",
                )}
              >
                <Icon className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold leading-tight tracking-tight">
                  {action.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {action.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
