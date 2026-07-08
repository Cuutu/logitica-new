"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import type { InformesPeriod } from "@/lib/informes/types";

const OPTIONS: { days: InformesPeriod; label: string }[] = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
];

export function InformesPeriodTabs({ active }: { active: InformesPeriod }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <div className="flex flex-wrap gap-2">
      {OPTIONS.map((opt) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("dias", String(opt.days));
        const href = `${pathname}?${params.toString()}`;
        return (
          <Link
            key={opt.days}
            href={href}
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-medium transition-colors min-h-10 inline-flex items-center",
              active === opt.days
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {opt.label}
          </Link>
        );
      })}
    </div>
  );
}
