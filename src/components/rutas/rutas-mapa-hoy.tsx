"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Map, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/page-header";
import {
  DepositoConfigSheet,
  rutasHeaderActionActive,
} from "@/components/rutas/deposito-config-sheet";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { loadMapaRutasHoy } from "@/app/admin/rutas/map-actions";
import type { DepositoLogistica } from "@/lib/logistica-deposito";
import type { MapaRutasHoyData } from "@/lib/rutas/mapa-hoy";
import type { MapPoint } from "@/lib/map-utils";
import { Button } from "@/components/ui/button";
import { AsignarChoferEnvioDialog } from "@/components/envios/asignar-chofer-envio-dialog";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import { desasignarEnvios } from "@/app/admin/envios/actions";
import { useAdminPanel } from "@/components/admin/admin-panel-context";

type ChoferOption = { id: string; nombre: string };

type Props = {
  initialMapa: MapaRutasHoyData | null;
  defaultOpen?: boolean;
  deposito: DepositoLogistica;
  choferes: ChoferOption[];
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

  const pendientes = points.some((p) => !p.rutaId && p.estado === "PENDIENTE");

  if (choferes.length === 0 && !pendientes) return null;

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-border/60 bg-muted/20 px-4 py-3 text-xs">
      {pendientes ? (
        <span className="flex items-center gap-1.5">
          <span className="size-3 shrink-0 rounded-full bg-slate-400" />
          <span className="font-medium">Sin asignar</span>
        </span>
      ) : null}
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
  initialMapa,
  defaultOpen = false,
  deposito,
  choferes,
  children,
}: Props) {
  const { canWrite } = useAdminPanel();
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [mapa, setMapa] = useState<MapaRutasHoyData | null>(initialMapa);
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [asignarOpen, setAsignarOpen] = useState(false);
  const [actionPending, startAction] = useTransition();

  function toggleMapa() {
    if (open) {
      setOpen(false);
      return;
    }

    if (mapa) {
      setOpen(true);
      return;
    }

    startTransition(async () => {
      const result = await loadMapaRutasHoy();
      if (!result.ok) {
        toast.error("No se pudo cargar el mapa");
        return;
      }
      setMapa(result.data);
      setOpen(true);
    });
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const points = mapa?.points ?? [];
  const routes = mapa?.routes ?? [];
  const selectedPoints = points.filter((p) => selectedIds.has(p.id));
  const selectedPendientes = selectedPoints.filter(
    (p) =>
      (p.estado === "PENDIENTE" || p.estado === "REPROGRAMADO") && !p.rutaId,
  );
  const selectedAsignados = selectedPoints.filter(
    (p) => p.estado === "ASIGNADO" && p.rutaId,
  );
  const canAsignar =
    selectedPendientes.length > 0 &&
    selectedPendientes.length === selectedIds.size;
  const canDesasignar =
    selectedAsignados.length > 0 &&
    selectedAsignados.length === selectedIds.size;

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function desasignarSeleccion() {
    if (!canDesasignar) return;
    const ids = [...selectedIds];
    startAction(async () => {
      const result = await desasignarEnvios({ envioIds: ids });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${result.count} envío${result.count === 1 ? "" : "s"} desasignado${result.count === 1 ? "" : "s"}`,
      );
      clearSelection();
      const reload = await loadMapaRutasHoy();
      if (reload.ok) setMapa(reload.data);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Rutas" actionsAlign="title">
        <div className="flex shrink-0 items-center gap-1.5">
          <DepositoConfigSheet deposito={deposito} />
          <button
            type="button"
            className={rutasHeaderActionActive(open)}
            onClick={toggleMapa}
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="size-4 shrink-0 animate-spin opacity-90" />
            ) : (
              <Map className="size-4 shrink-0 opacity-90" aria-hidden />
            )}
            {pending ? "Cargando…" : open ? "Ocultar mapa" : "Ver mapa"}
          </button>
        </div>
      </PageHeader>

      {open ? (
        <div className="surface-card overflow-hidden">
          {points.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No hay envíos con coordenadas para mostrar.
            </p>
          ) : (
            <>
              <ChoferLegend points={points} />
              {canWrite ? (
                <p className="border-b border-border/60 px-4 py-2 text-xs text-muted-foreground">
                  Tocá pines para seleccionar · pendientes o asignados (mismo
                  tipo)
                  {mapa?.pendienteCount
                    ? ` · ${mapa.pendienteCount} sin asignar`
                    : ""}
                </p>
              ) : null}
              <MapaEnvios
                points={points}
                routes={routes}
                height="min(60vh, 520px)"
                showLegend={false}
                selectedIds={canWrite ? selectedIds : undefined}
                onToggleSelect={canWrite ? toggleSelect : undefined}
              />
              {canWrite && selectedIds.size > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
                  <p className="text-sm font-medium tabular-nums">
                    {selectedIds.size} seleccionado
                    {selectedIds.size === 1 ? "" : "s"}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={clearSelection}
                      disabled={actionPending}
                    >
                      Limpiar
                    </Button>
                    {canDesasignar ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionPending}
                        onClick={desasignarSeleccion}
                      >
                        Desasignar
                      </Button>
                    ) : null}
                    {canAsignar ? (
                      <>
                        <AsignarAutomaticoButton
                          envioIds={[...selectedIds]}
                          label="Auto"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={actionPending}
                          onClick={() => setAsignarOpen(true)}
                        >
                          Asignar
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {children}

      <AsignarChoferEnvioDialog
        envioIds={[...selectedIds]}
        choferes={choferes}
        open={asignarOpen}
        mode="asignar"
        onOpenChange={setAsignarOpen}
        onAssigned={() => {
          clearSelection();
          startAction(async () => {
            const reload = await loadMapaRutasHoy();
            if (reload.ok) setMapa(reload.data);
            router.refresh();
          });
        }}
      />
    </div>
  );
}
