"use client";

import { useMemo, useState } from "react";
import { Map } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import {
  DepositoConfigSheet,
  rutasHeaderActionActive,
} from "@/components/rutas/deposito-config-sheet";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import type { DepositoLogistica } from "@/lib/logistica-deposito";
import type { MapPoint, MapRouteLayer } from "@/lib/map-utils";

type Props = {
  points: MapPoint[];
  routes: MapRouteLayer[];
  defaultOpen?: boolean;
  deposito: DepositoLogistica;
  children: React.ReactNode;
};

function ChoferLegend({ points }: { points: MapPoint[] }) {
  const choferes = useMemo(() => {
    const seen = new Set<string>();
    const items: { nombre: string; color: string }[] = [];
    for (const p of points) {
      if (!p.choferNombre || !p.routeColor || seen.has(p.choferNombre)) continue;
      seen.add(p.choferNombre);
      items.push({ nombre: p.choferNombre, color: p.routeColor });
    }
    return items.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [points]);

  if (choferes.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-border/60 bg-muted/20 px-4 py-3 text-xs">
      {choferes.map((c) => (
        <span key={c.nombre} className="flex items-center gap-1.5">
          <span
            className="size-3 shrink-0 rounded-full"
            style={{ backgroundColor: c.color }}
          />
          <span className="font-medium">{c.nombre}</span>
        </span>
      ))}
    </div>
  );
}

export function RutasMapaHoy({
  points,
  routes,
  defaultOpen = false,
  deposito,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="space-y-8">
      <PageHeader title="Rutas" actionsAlign="title">
        <div className="flex shrink-0 items-center gap-1.5">
          <DepositoConfigSheet deposito={deposito} />
          <button
            type="button"
            className={rutasHeaderActionActive(open)}
            onClick={() => setOpen((v) => !v)}
          >
            <Map className="size-4 shrink-0 opacity-90" aria-hidden />
            {open ? "Ocultar mapa" : "Ver mapa"}
          </button>
        </div>
      </PageHeader>

      {open ? (
        <div className="surface-card overflow-hidden">
          {points.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No hay envíos asignados a choferes hoy.
            </p>
          ) : (
            <>
              <ChoferLegend points={points} />
              <MapaEnvios
                points={points}
                routes={routes}
                height="min(60vh, 520px)"
                showLegend={false}
              />
            </>
          )}
        </div>
      ) : null}

      {children}
    </div>
  );
}
