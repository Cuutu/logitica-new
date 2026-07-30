"use client";

import {
  Camera,
  FileSpreadsheet,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_DRIVERS } from "../mock-data";
import {
  demoStatusBuckets,
  type DemoOrder,
  type DemoScreen,
} from "../types";

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300",
          pct >= 80
            ? "bg-primary"
            : pct >= 40
              ? "bg-amber-500"
              : "bg-muted-foreground/40",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function InicioScreen({
  orders,
  onNavigate,
  onOpenRuta,
}: {
  orders: DemoOrder[];
  onNavigate: (s: DemoScreen) => void;
  onOpenRuta: (driverId: string) => void;
}) {
  const counts = demoStatusBuckets(orders);

  const kpis = [
    {
      label: "No asignado",
      value: counts.pendiente,
      text: "text-blue-400",
      dot: "bg-blue-400",
    },
    {
      label: "En camino",
      value: counts.en_camino,
      text: "text-amber-400",
      dot: "bg-amber-400",
    },
    {
      label: "Entregado",
      value: counts.entregado,
      text: "text-emerald-400",
      dot: "bg-emerald-400",
    },
  ];

  const choferesHoy = DEMO_DRIVERS.map((d) => {
    const route = orders.filter((o) => o.driverId === d.id);
    const entregados = route.filter((o) => o.status === "entregado").length;
    const enCamino = route.filter((o) => o.status === "en_camino").length;
    const total = route.length;
    const progress = total ? Math.round((entregados / total) * 100) : 0;
    return {
      ...d,
      total,
      entregados,
      enCamino,
      progress,
      enCurso: total > 0 && entregados < total,
    };
  }).filter((c) => c.total > 0);

  return (
    <div className="space-y-5 px-4 pb-4 pt-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Demo</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tu operación de hoy, en un solo lugar.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border/80 text-sm font-medium active:bg-muted/40"
        >
          <FileSpreadsheet className="size-4 opacity-80" />
          Excel
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border/80 text-sm font-medium active:bg-muted/40"
        >
          <Camera className="size-4 opacity-80" />
          Captura
        </button>
        <button
          type="button"
          onClick={() => onNavigate("envios")}
          className="col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          <Package className="size-4" />
          Nuevo envío
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          readOnly
          placeholder="Teléfono, tienda, chofer..."
          className="h-11 w-full rounded-xl border border-border/80 bg-muted/30 pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate("envios")}
            className="surface-card min-w-0 p-2.5 text-left"
          >
            <div className="flex items-start justify-between gap-1">
              <span
                className={cn(
                  "truncate text-[9px] font-medium uppercase tracking-wide",
                  k.text,
                )}
              >
                {k.label}
              </span>
              <span className={cn("mt-0.5 size-1.5 rounded-full", k.dot)} />
            </div>
            <p className="mt-1.5 text-xl font-bold tabular-nums">{k.value}</p>
          </button>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Truck className="size-3.5" />
            Choferes hoy ({choferesHoy.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("rutas")}
            className="text-xs font-medium text-primary"
          >
            Ver mapa
          </button>
        </div>

        {choferesHoy.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nadie con ruta asignada hoy.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("rutas")}
              className="mt-2 text-sm font-medium text-primary"
            >
              Armar rutas
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {choferesHoy.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onOpenRuta(c.id)}
                  className="w-full rounded-xl border border-border/80 p-3.5 text-left transition-colors active:bg-muted/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{c.name}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                            c.enCurso
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {c.enCurso ? "En curso" : "Finalizada"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                        {c.entregados}/{c.total} entregados
                        {c.enCamino > 0
                          ? ` · ${c.enCamino} en camino`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-bold tabular-nums">
                      {c.progress}%
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <ProgressBar pct={c.progress} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
