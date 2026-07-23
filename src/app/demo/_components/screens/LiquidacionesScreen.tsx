"use client";

import { ChevronRight, Users, Truck } from "lucide-react";
import type { DemoScreen } from "../types";

export function LiquidacionesScreen({
  onNavigate,
}: {
  onNavigate: (s: DemoScreen) => void;
}) {
  return (
    <div className="space-y-5 px-4 pb-4 pt-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Liquidaciones</h1>
        <p className="text-xs text-muted-foreground">
          Cobrá a clientes y pagá a choferes
        </p>
      </header>

      <button
        type="button"
        onClick={() => onNavigate("clientes")}
        className="surface-card flex w-full items-center gap-3 p-4 text-left active:bg-muted/40"
      >
        <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
          <Users className="size-5" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Clientes</span>
          <span className="text-xs text-muted-foreground">
            Cobrar · $79.500 pendiente
          </span>
          <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            Cobrar
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>

      <button
        type="button"
        onClick={() => onNavigate("choferes")}
        className="surface-card flex w-full items-center gap-3 p-4 text-left active:bg-muted/40"
      >
        <span className="flex size-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700">
          <Truck className="size-5" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Choferes</span>
          <span className="text-xs text-muted-foreground">
            Pagar · $52.400 del período
          </span>
          <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
            Pagar
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>

      <p className="text-center text-xs text-muted-foreground">
        En la demo los montos son de ejemplo.
      </p>
    </div>
  );
}
