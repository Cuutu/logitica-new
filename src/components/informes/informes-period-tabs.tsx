"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { cn } from "@/lib/utils";
import type { InformesPeriodKey } from "@/lib/informes/types";

const OPTIONS: { key: InformesPeriodKey; label: string }[] = [
  { key: 7, label: "7 días" },
  { key: 30, label: "30 días" },
  { key: 90, label: "90 días" },
  { key: "custom", label: "Personalizado" },
];

export function InformesPeriodTabs({
  active,
  from,
  to,
  rangeLabel,
}: {
  active: InformesPeriodKey;
  from: string;
  to: string;
  rangeLabel: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  function hrefFor(key: InformesPeriodKey) {
    const params = new URLSearchParams(searchParams.toString());
    if (key === "custom") {
      params.set("dias", "custom");
      params.set("desde", from);
      params.set("hasta", to);
    } else {
      params.set("dias", String(key));
      params.delete("desde");
      params.delete("hasta");
    }
    return `${pathname}?${params.toString()}`;
  }

  return (
    <div className="space-y-2.5 md:space-y-3">
      <div className="-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible">
        {OPTIONS.map((opt) => {
          const isActive = active === opt.key;
          return (
            <Link
              key={String(opt.key)}
              href={hrefFor(opt.key)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {opt.label}
            </Link>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">
        Período:{" "}
        <span className="font-medium text-foreground/90">{rangeLabel}</span>
      </p>

      {active === "custom" ? (
        <div className="max-w-md">
          <DateRangePicker
            id="informes-periodo-custom"
            label="Rango personalizado"
            desde={from}
            hasta={to}
            onChange={({ desde, hasta }) => {
              if (!desde || !hasta) return;
              const params = new URLSearchParams(searchParams.toString());
              params.set("dias", "custom");
              params.set("desde", desde);
              params.set("hasta", hasta);
              router.push(`${pathname}?${params.toString()}`);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
