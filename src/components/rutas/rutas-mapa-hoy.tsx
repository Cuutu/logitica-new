"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Map, Loader2, Sparkles, X } from "lucide-react";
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
import { DiaPlanLinks } from "@/components/asignacion/dia-plan-toggle";
import type { DiaPlan } from "@/lib/asignacion/dia-plan";
import { cn } from "@/lib/utils";

type ChoferOption = { id: string; nombre: string };

type Props = {
  initialMapa: MapaRutasHoyData | null;
  defaultOpen?: boolean;
  deposito: DepositoLogistica;
  choferes: ChoferOption[];
  /** Día que se está viendo (?dia=manana). El mapa existe solo para hoy. */
  dia?: DiaPlan;
  diaNav?: {
    hrefs: Record<DiaPlan, string>;
    labels: Record<DiaPlan, string>;
  };
  children: React.ReactNode;
};

function ChoferLegend({
  points,
  pendienteCount,
}: {
  points: MapPoint[];
  pendienteCount?: number;
}) {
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

  const pendientes =
    (pendienteCount ?? 0) > 0 ||
    points.some(
      (p) =>
        !p.rutaId &&
        (p.estado === "PENDIENTE" || p.estado === "REPROGRAMADO"),
    );

  if (choferes.length === 0 && !pendientes) return null;

  return (
    <div className="space-y-2 border-b border-border/60 bg-muted/15 px-4 py-3">
      <div className="-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {pendientes ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/50 bg-card/60 px-2.5 py-1 text-xs font-medium text-foreground">
            <span className="size-2.5 shrink-0 rounded-full bg-slate-400" />
            Sin asignar
          </span>
        ) : null}
        {choferes.map((c) => (
          <span
            key={c.nombre}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/50 bg-card/60 px-2.5 py-1 text-xs font-medium text-foreground"
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            {c.nombre}
          </span>
        ))}
      </div>
    </div>
  );
}

function MapaSeleccionToolbar({
  count,
  canAsignar,
  canDesasignar,
  actionPending,
  onClear,
  onDesasignar,
  onAsignar,
  selectedIds,
  dia,
}: {
  count: number;
  canAsignar: boolean;
  canDesasignar: boolean;
  actionPending: boolean;
  onClear: () => void;
  onDesasignar: () => void;
  onAsignar: () => void;
  selectedIds: string[];
  dia: DiaPlan;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-[1100] px-3",
        "pb-[max(0.5rem,env(safe-area-inset-bottom))]",
      )}
    >
      <div
        role="toolbar"
        aria-label="Acciones de selección"
        className={cn(
          "pointer-events-auto rounded-2xl border border-border/70 bg-card p-2 shadow-[0_8px_28px_rgba(0,0,0,0.4)]",
          "flex flex-col gap-2 min-[400px]:flex-row min-[400px]:items-center min-[400px]:justify-between",
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200",
        )}
      >
        <p className="min-w-0 shrink px-1 text-sm font-medium tabular-nums text-foreground max-[399px]:text-center">
          {count} seleccionado{count === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-1.5 max-[399px]:justify-center">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onClear}
            disabled={actionPending}
            aria-label="Limpiar selección"
            className="h-10 gap-1.5 px-2.5"
          >
            <X className="size-3.5" aria-hidden />
            Limpiar
          </Button>
          {canDesasignar ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actionPending}
              onClick={onDesasignar}
              className="h-10 px-2.5"
            >
              Desasignar
            </Button>
          ) : null}
          {canAsignar ? (
            <>
              <AsignarAutomaticoButton
                envioIds={selectedIds}
                defaultDia={dia}
                label="Autoasignar"
                icon={<Sparkles className="size-3.5" aria-hidden />}
                className="h-10 gap-1.5 px-2.5 text-[0.8rem] max-[360px]:px-2"
              />
              <Button
                type="button"
                size="sm"
                disabled={actionPending}
                onClick={onAsignar}
                className="h-10 px-3 font-semibold"
              >
                Asignar
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function RutasMapaHoy({
  initialMapa,
  defaultOpen = false,
  deposito,
  choferes,
  dia = "hoy",
  diaNav,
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
  const hasSelection = canWrite && selectedIds.size > 0;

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
    <div className="space-y-6 md:space-y-8">
      <PageHeader title="Rutas" actionsAlign="title">
        <div className="flex h-9 shrink-0 items-center gap-2">
          <DepositoConfigSheet deposito={deposito} />
          {dia === "hoy" ? (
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
          ) : null}
        </div>
      </PageHeader>

      {diaNav ? (
        <div className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 md:-mt-4">
          <DiaPlanLinks dia={dia} hrefs={diaNav.hrefs} labels={diaNav.labels} />
          {dia === "manana" ? (
            <p className="text-xs text-muted-foreground">
              Planificá las rutas de mañana. Quedan planificadas y el chofer
              las ve recién ese día.
            </p>
          ) : null}
        </div>
      ) : null}

      {open && dia === "hoy" ? (
        <div className="surface-card overflow-hidden">
          {points.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No hay envíos con coordenadas para mostrar.
            </p>
          ) : (
            <>
              <ChoferLegend
                points={points}
                pendienteCount={mapa?.pendienteCount}
              />
              {canWrite ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-2">
                  <p className="text-xs text-muted-foreground">
                    Tocá los pines para seleccionar
                  </p>
                  {mapa?.pendienteCount ? (
                    <span className="inline-flex rounded-full border border-border/50 bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground">
                      {mapa.pendienteCount === 1
                        ? "1 sin asignar"
                        : `${mapa.pendienteCount} sin asignar`}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <div className="relative">
                <MapaEnvios
                  points={points}
                  routes={routes}
                  height="min(60vh, 520px)"
                  showLegend={false}
                  selectedIds={canWrite ? selectedIds : undefined}
                  onToggleSelect={canWrite ? toggleSelect : undefined}
                  selectionToolbarActive={hasSelection}
                />
                {hasSelection ? (
                  <MapaSeleccionToolbar
                    count={selectedIds.size}
                    canAsignar={canAsignar}
                    canDesasignar={canDesasignar}
                    actionPending={actionPending}
                    onClear={clearSelection}
                    onDesasignar={desasignarSeleccion}
                    onAsignar={() => setAsignarOpen(true)}
                    selectedIds={[...selectedIds]}
                    dia={dia}
                  />
                ) : null}
              </div>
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
        defaultDia={dia}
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
