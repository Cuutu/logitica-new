"use client";

import { cn } from "@/lib/utils";
import { DEMO_DRIVERS } from "../mock-data";
import type { DemoOrder } from "../types";
import { DEMO_STATUS_LABEL } from "../types";

const BADGE: Record<
  DemoOrder["status"],
  { bg: string; text: string; dot: string }
> = {
  pendiente: {
    bg: "bg-slate-500/20",
    text: "text-slate-300",
    dot: "bg-slate-400",
  },
  asignado: {
    bg: "bg-blue-500/15",
    text: "text-blue-300",
    dot: "bg-blue-400",
  },
  en_camino: {
    bg: "bg-amber-500/15",
    text: "text-amber-300",
    dot: "bg-amber-400",
  },
  entregado: {
    bg: "bg-emerald-500/15",
    text: "text-emerald-300",
    dot: "bg-emerald-400",
  },
};

export function EnviosScreen({
  orders,
  selectedId,
  onSelect,
  onMarkDelivered,
  onStartOne,
}: {
  orders: DemoOrder[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMarkDelivered: (id: string) => void;
  onStartOne: (id: string) => void;
}) {
  return (
    <div className="pb-4">
      <header className="border-b border-border/70 px-4 py-3">
        <h1 className="text-xl font-semibold tracking-tight">Envíos</h1>
        <p className="text-xs text-muted-foreground">{orders.length} del día</p>
      </header>
      <ul className="divide-y divide-border/60">
        {orders.map((o) => {
          const style = BADGE[o.status];
          const selected = selectedId === o.id;
          const driver = DEMO_DRIVERS.find((d) => d.id === o.driverId);
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onSelect(o.id)}
                className={cn(
                  "flex w-full flex-col gap-2 px-4 py-3 text-left",
                  selected ? "bg-primary/10" : "active:bg-muted/40",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-muted-foreground">
                      #{o.id}
                      {o.orden != null ? ` · Parada ${o.orden}` : ""}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium">
                      {o.address}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {o.barrio}
                      {driver ? ` · ${driver.name}` : ""}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                      style.bg,
                      style.text,
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", style.dot)} />
                    {DEMO_STATUS_LABEL[o.status]}
                  </span>
                </div>
                {selected && o.status === "asignado" ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartOne(o.id);
                    }}
                    className="inline-flex w-fit rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-black"
                  >
                    Pasar a en camino
                  </span>
                ) : null}
                {selected && o.status === "en_camino" ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onMarkDelivered(o.id);
                    }}
                    className="inline-flex w-fit rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
                  >
                    Marcar entregado
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
