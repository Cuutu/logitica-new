"use client";

import { Package, Truck, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export type DemoRole = "admin" | "chofer" | "cliente";

const ROLES: {
  id: DemoRole;
  label: string;
  icon: typeof Package;
}[] = [
  { id: "admin", label: "Admin", icon: Package },
  { id: "chofer", label: "Chofer", icon: Truck },
  { id: "cliente", label: "Tienda", icon: UserRound },
];

export function DemoRoleSwitcher({
  role,
  onChange,
}: {
  role: DemoRole;
  onChange: (role: DemoRole) => void;
}) {
  return (
    <div className="mx-auto mb-5 w-full max-w-none md:max-w-[390px]">
      <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
        Ver como
      </p>
      <div className="flex gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5">
        {ROLES.map(({ id, label, icon: Icon }) => {
          const active = role === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-medium transition-colors",
                active
                  ? "bg-[#05BA75]/15 text-[#05BA75] shadow-[inset_0_0_0_1px_rgba(5,186,117,0.35)]"
                  : "text-white/45 hover:bg-white/[0.06] hover:text-white/70",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
