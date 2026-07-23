"use client";

import { useState } from "react";
import { ChevronRight, Map, Truck, Warehouse } from "lucide-react";
import { cn } from "@/lib/utils";
import { LiveMap } from "../LiveMap";
import { DEMO_DRIVERS } from "../mock-data";
import type { DemoOrder } from "../types";

export function RutasScreen({
  orders,
  focusedDriverId,
  onFocusDriver,
  onSelectOrder,
  onOpenRuta,
}: {
  orders: DemoOrder[];
  focusedDriverId: string | null;
  onFocusDriver: (id: string | null) => void;
  onSelectOrder: (id: string) => void;
  onOpenRuta: (driverId: string) => void;
}) {
  const [mapaOpen, setMapaOpen] = useState(false);
  const conRuta = DEMO_DRIVERS.filter((d) =>
    orders.some((o) => o.driverId === d.id),
  ).length;

  return (
    <div className="pb-4">
      <header className="flex items-start justify-between gap-2 px-4 pb-3 pt-4">
        <h1 className="text-2xl font-semibold tracking-tight">Rutas</h1>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 px-2.5 py-1.5 text-[11px] font-medium text-primary"
          >
            <Warehouse className="size-3.5" />
            Depósito
            <span className="size-1.5 rounded-full bg-primary" />
          </button>
          <button
            type="button"
            onClick={() => setMapaOpen((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium",
              mapaOpen
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/80 text-foreground",
            )}
          >
            <Map className="size-3.5 opacity-90" />
            {mapaOpen ? "Ocultar mapa" : "Ver mapa"}
          </button>
        </div>
      </header>

      <div className="space-y-5 px-4">
        {mapaOpen ? (
          <div className="surface-card overflow-hidden">
            <LiveMap
              orders={orders}
              drivers={DEMO_DRIVERS}
              focusedDriverId={focusedDriverId}
              highlightedOrderId={null}
              onSelectOrder={onSelectOrder}
              onSelectDriver={onFocusDriver}
              compact
            />
          </div>
        ) : null}

        <section>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Choferes hoy ({conRuta}/{DEMO_DRIVERS.length})
          </p>
          <ul className="space-y-2">
            {DEMO_DRIVERS.map((driver) => {
              const route = orders.filter((o) => o.driverId === driver.id);
              const count = route.length;
              const entregados = route.filter(
                (o) => o.status === "entregado",
              ).length;
              const enCamino = route.filter(
                (o) => o.status === "en_camino",
              ).length;
              const pct = count
                ? Math.round((entregados / count) * 100)
                : 0;
              const enCurso = count > 0 && entregados < count;
              const sinParadas = count === 0;

              return (
                <li key={driver.id}>
                  <button
                    type="button"
                    onClick={() => onOpenRuta(driver.id)}
                    className="surface-card flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-muted/30"
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        sinParadas
                          ? "bg-muted text-muted-foreground"
                          : "bg-primary/10 text-primary",
                      )}
                    >
                      <Truck className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{driver.name}</p>
                        {sinParadas ? (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Sin paradas
                          </span>
                        ) : enCurso ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                            En curso
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Lista
                          </span>
                        )}
                      </div>
                      {!sinParadas ? (
                        <>
                          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                            {entregados}/{count} entregados
                            {enCamino > 0
                              ? ` · ${enCamino} en camino`
                              : ""}
                          </p>
                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-sm font-bold tabular-nums">
                              {pct}%
                            </span>
                          </div>
                        </>
                      ) : null}
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
