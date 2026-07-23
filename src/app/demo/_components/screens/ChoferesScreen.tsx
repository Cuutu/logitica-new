"use client";

import { Truck } from "lucide-react";
import { DEMO_DRIVERS } from "../mock-data";
import type { DemoOrder } from "../types";

export function ChoferesScreen({ orders }: { orders: DemoOrder[] }) {
  return (
    <div className="pb-4">
      <header className="border-b px-4 py-3">
        <h1 className="text-xl font-semibold tracking-tight">Choferes</h1>
        <p className="text-xs text-muted-foreground">
          {DEMO_DRIVERS.length} activos · demo
        </p>
      </header>
      <ul className="divide-y">
        {DEMO_DRIVERS.map((d) => {
          const route = orders.filter((o) => o.driverId === d.id);
          const done = route.filter((o) => o.status === "entregado").length;
          return (
            <li key={d.id} className="flex items-center gap-3 px-4 py-3.5">
              <span
                className="flex size-10 items-center justify-center rounded-xl"
                style={{ background: `${d.color}18`, color: d.color }}
              >
                <Truck className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{d.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  Cupo {d.capacity} · {done}/{route.length} entregados hoy
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                Activo
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
