"use client";

import { ArrowLeft, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { LiveMap } from "../LiveMap";
import { DEMO_DRIVERS } from "../mock-data";
import type { DemoOrder } from "../types";
import { DEMO_STATUS_LABEL } from "../types";

const BADGE: Record<
  DemoOrder["status"],
  { bg: string; text: string }
> = {
  pendiente: { bg: "bg-slate-500/20", text: "text-slate-300" },
  asignado: { bg: "bg-blue-500/15", text: "text-blue-300" },
  en_camino: { bg: "bg-amber-500/15", text: "text-amber-300" },
  entregado: { bg: "bg-emerald-500/15", text: "text-emerald-300" },
};

export function RutaDetalleScreen({
  driverId,
  orders,
  onBack,
  onMarkDelivered,
}: {
  driverId: string;
  orders: DemoOrder[];
  onBack: () => void;
  onMarkDelivered: (id: string) => void;
}) {
  const driver = DEMO_DRIVERS.find((d) => d.id === driverId);
  const stops = orders
    .filter((o) => o.driverId === driverId)
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  const entregados = stops.filter((o) => o.status === "entregado").length;
  const pct = stops.length
    ? Math.round((entregados / stops.length) * 100)
    : 0;

  if (!driver) {
    return (
      <div className="p-4">
        <button type="button" onClick={onBack} className="text-sm text-primary">
          ← Volver
        </button>
      </div>
    );
  }

  return (
    <div className="pb-4">
      <header className="flex items-center gap-2 border-b border-border/70 px-3 py-3">
        <button
          type="button"
          onClick={onBack}
          className="flex size-9 items-center justify-center rounded-lg active:bg-muted/40"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">{driver.name}</h1>
          <p className="text-xs text-muted-foreground">
            Ruta de hoy · {entregados}/{stops.length} · {pct}%
          </p>
        </div>
        <span
          className="flex size-9 items-center justify-center rounded-xl"
          style={{ background: `${driver.color}22`, color: driver.color }}
        >
          <Truck className="size-4" />
        </span>
      </header>

      <div className="border-b">
        <LiveMap
          orders={orders.filter((o) => o.driverId === driverId)}
          drivers={[driver]}
          focusedDriverId={driverId}
          highlightedOrderId={null}
          onSelectOrder={() => {}}
          onSelectDriver={() => {}}
          compact
        />
      </div>

      <ul className="divide-y divide-border/60">
        {stops.map((o) => {
          const style = BADGE[o.status];
          return (
            <li key={o.id} className="flex items-start gap-3 px-4 py-3">
              <span
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ background: driver.color }}
              >
                {o.orden}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{o.address}</p>
                <p className="text-[11px] text-muted-foreground">
                  #{o.id} · {o.barrio}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-medium",
                      style.bg,
                      style.text,
                    )}
                  >
                    {DEMO_STATUS_LABEL[o.status]}
                  </span>
                  {o.status === "en_camino" || o.status === "asignado" ? (
                    <button
                      type="button"
                      onClick={() => onMarkDelivered(o.id)}
                      className="rounded-lg bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground"
                    >
                      Marcar entregado
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
        {stops.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-muted-foreground">
            Sin paradas asignadas
          </li>
        ) : null}
      </ul>
    </div>
  );
}
