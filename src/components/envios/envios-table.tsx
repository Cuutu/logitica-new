"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EstadoBadge } from "@/components/envios/estado-badge";
import {
  AsignarChoferEnvioDialog,
  type AsignarChoferEnvioTarget,
  type AsignarChoferResult,
} from "@/components/envios/asignar-chofer-envio-dialog";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { envioBarrioLabel, envioCalleLabel } from "@/lib/envio/barrio";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import { formatDateTimeAr } from "@/lib/timezone-ar";
import { isMlUnmappedStatusAlert } from "@/lib/mercadolibre/alerts";
import { MapPinOff } from "lucide-react";
import {
  analizarSeleccion,
  esAsignableEnLote,
  esSeleccionableEnLote,
} from "@/lib/asignacion/seleccion-masiva";
import type { ChoferAnterior } from "@/lib/asignacion/reprogramar";
import { envioDetailHref } from "@/app/admin/envios/filtros";
import { ReprogramarEnviosDialog } from "@/components/envios/reprogramar-envios-dialog";

export type EnvioRow = {
  id: string;
  destinatario: string;
  direccion: string;
  barrio: string | null;
  localidad: string | null;
  estado: EstadoEnvio;
  createdAt: Date;
  tipoOrigen?: "CLIENTE" | "PARTICULAR";
  cliente: { nombre: string; systemKey?: string | null };
  zona: { nombre: string } | null;
  ruta: {
    choferId: string;
    chofer: { user: { nombre: string } };
  } | null;
  alertaOperativa?: string | null;
  lat?: number | null;
  lng?: number | null;
  externalId?: string | null;
  externalOrderNumber?: string | null;
  /** FALLIDO / REPROGRAMADO: chofer de la ruta anterior (sugerido al reprogramar). */
  choferAnterior?: ChoferAnterior | null;
};

type ChoferOption = { id: string; nombre: string };

type OptimisticAssign = {
  choferId: string;
  choferNombre: string;
};

const ASIGNABLE: EstadoEnvio[] = ["PENDIENTE", "REPROGRAMADO", "ASIGNADO"];

function filaSeleccion(envio: EnvioRow) {
  return { estado: envio.estado, tieneRuta: envio.ruta != null };
}

function isBulkAssignable(envio: EnvioRow) {
  return esAsignableEnLote(filaSeleccion(envio));
}

function isBulkSelectable(envio: EnvioRow) {
  return esSeleccionableEnLote(filaSeleccion(envio));
}

function sinUbicacion(envio: EnvioRow) {
  return envio.lat === null || envio.lng === null;
}

function SinUbicacionBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950 dark:bg-amber-950 dark:text-amber-100"
      title="No se pudo ubicar la dirección en el mapa"
    >
      <MapPinOff className="size-3" aria-hidden />
      Sin ubicación
    </span>
  );
}

function formatDate(date: Date) {
  return formatDateTimeAr(new Date(date));
}

function envioLabels(envio: EnvioRow) {
  return {
    barrio: envioBarrioLabel(envio.direccion, envio.zona?.nombre, envio),
    calle: envioCalleLabel(envio.direccion),
  };
}

function toAsignarTarget(envio: EnvioRow): AsignarChoferEnvioTarget {
  const { barrio, calle } = envioLabels(envio);
  return {
    id: envio.id,
    barrio,
    calle,
    estado: envio.estado,
    choferId: envio.ruta?.choferId ?? null,
  };
}

function estadoBadgeLabel(envio: EnvioRow) {
  if (envio.estado === "ASIGNADO" && envio.ruta?.chofer.user.nombre) {
    return envio.ruta.chofer.user.nombre;
  }
  return undefined;
}

function EstadoAction({
  envio,
  barrio,
  canWrite,
  onAssign,
}: {
  envio: EnvioRow;
  barrio: string;
  canWrite: boolean;
  onAssign: () => void;
}) {
  const asignable = canWrite && ASIGNABLE.includes(envio.estado);
  const badgeLabel = estadoBadgeLabel(envio);

  if (!asignable) {
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <EstadoBadge
          estado={envio.estado}
          label={badgeLabel}
          className="shrink-0"
        />
        {isMlUnmappedStatusAlert(envio.alertaOperativa) ? (
          <span
            className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950 dark:bg-amber-950 dark:text-amber-100"
            title={envio.alertaOperativa ?? undefined}
          >
            ML revisar
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onAssign}
      className="shrink-0 rounded-full transition-opacity hover:opacity-80 active:scale-[0.98]"
      aria-label={
        badgeLabel
          ? `Cambiar chofer (${badgeLabel})`
          : `Asignar chofer (${barrio})`
      }
    >
      <EstadoBadge estado={envio.estado} label={badgeLabel} />
    </button>
  );
}

function EnvioDestino({
  barrio,
  calle,
  envio,
  className,
}: {
  barrio: string;
  calle: string;
  envio?: EnvioRow;
  className?: string;
}) {
  const pedido = envio?.externalOrderNumber || envio?.externalId;
  return (
    <div className={cn("min-w-0", className)}>
      <p className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium leading-snug">{barrio}</span>
        {envio && sinUbicacion(envio) ? <SinUbicacionBadge /> : null}
      </p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {calle}
        {pedido ? ` · #${pedido}` : ""}
      </p>
    </div>
  );
}

function VerDetallesLink({
  envioId,
  volverQuery,
  className,
}: {
  envioId: string;
  volverQuery?: string;
  className?: string;
}) {
  return (
    <Link
      href={envioDetailHref(envioId, volverQuery)}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "shrink-0",
        className,
      )}
    >
      Ver detalles
    </Link>
  );
}

function applyOptimistic(
  envio: EnvioRow,
  optimistic: Map<string, OptimisticAssign>,
): EnvioRow {
  const patch = optimistic.get(envio.id);
  if (!patch) return envio;
  if (envio.estado === "ASIGNADO" && envio.ruta?.choferId === patch.choferId) {
    return envio;
  }
  return {
    ...envio,
    estado: "ASIGNADO",
    ruta: {
      choferId: patch.choferId,
      chofer: { user: { nombre: patch.choferNombre } },
    },
  };
}

export function EnviosTable({
  envios,
  choferes,
  listQuery,
  filtrado = false,
}: {
  envios: EnvioRow[];
  choferes: ChoferOption[];
  /** Query del listado actual → "← Volver" del detalle vuelve igual. */
  listQuery?: string;
  filtrado?: boolean;
}) {
  const { canWrite } = useAdminPanel();
  const [asignarTarget, setAsignarTarget] =
    useState<AsignarChoferEnvioTarget | null>(null);
  const [bulkIds, setBulkIds] = useState<string[] | null>(null);
  const [bulkMode, setBulkMode] = useState<"asignar" | "reasignar">("asignar");
  const [asignarOpen, setAsignarOpen] = useState(false);
  const [reprogramarOpen, setReprogramarOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [optimistic, setOptimistic] = useState<
    Map<string, OptimisticAssign>
  >(new Map());
  /** Ocultá filas al toque tras assign (no esperar refresh). */
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setOptimistic((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Map(prev);
      for (const [id, patch] of prev) {
        const row = envios.find((e) => e.id === id);
        if (!row) {
          next.delete(id);
          changed = true;
          continue;
        }
        if (
          row.estado === "ASIGNADO" &&
          row.ruta?.choferId === patch.choferId
        ) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setHiddenIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set(prev);
      for (const id of prev) {
        const row = envios.find((e) => e.id === id);
        if (
          !row ||
          (row.estado === "ASIGNADO" && row.ruta != null) ||
          !isBulkAssignable(row)
        ) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [envios]);

  const displayEnvios = useMemo(
    () =>
      envios
        .filter((e) => !hiddenIds.has(e.id))
        .map((e) => applyOptimistic(e, optimistic)),
    [envios, optimistic, hiddenIds],
  );

  const selectableIds = useMemo(
    () =>
      canWrite
        ? displayEnvios.filter(isBulkSelectable).map((e) => e.id)
        : ([] as string[]),
    [canWrite, displayEnvios],
  );

  const selectedRows = useMemo(
    () => displayEnvios.filter((e) => selectedIds.has(e.id)),
    [displayEnvios, selectedIds],
  );
  const seleccion = useMemo(
    () => analizarSeleccion(selectedRows.map(filaSeleccion)),
    [selectedRows],
  );
  const selectedAllAsignados =
    seleccion.asignar.habilitada && seleccion.asignar.modo === "reasignar";
  const selectedAllPendientes = seleccion.auto;

  const allSelectableSelected =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selectedIds.has(id));

  const selectedCount = selectedRows.length;

  function toggleOne(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? new Set(selectableIds) : new Set());
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function openAsignar(envio: EnvioRow) {
    if (!canWrite || !ASIGNABLE.includes(envio.estado)) return;
    setBulkIds(null);
    setBulkMode(envio.estado === "ASIGNADO" ? "reasignar" : "asignar");
    setAsignarTarget(toAsignarTarget(envio));
    setAsignarOpen(true);
  }

  function openBulkAsignar() {
    if (!canWrite || selectedCount === 0) return;
    if (!selectedAllPendientes && !selectedAllAsignados) {
      return;
    }
    setAsignarTarget(null);
    setBulkMode(selectedAllAsignados ? "reasignar" : "asignar");
    setBulkIds(selectedRows.map((e) => e.id));
    setAsignarOpen(true);
  }

  function openBulkReprogramar() {
    if (!canWrite || !seleccion.reprogramar.habilitada) return;
    setReprogramarOpen(true);
  }

  function handleAsignarOpenChange(open: boolean) {
    setAsignarOpen(open);
    if (!open) {
      setAsignarTarget(null);
      setBulkIds(null);
      setBulkMode("asignar");
    }
  }

  function handleAssigned(result: AsignarChoferResult) {
    clearSelection();
    if (!result.choferId) {
      setOptimistic((prev) => {
        const next = new Map(prev);
        for (const id of result.envioIds) next.delete(id);
        return next;
      });
      setHiddenIds((prev) => {
        const next = new Set(prev);
        for (const id of result.envioIds) next.delete(id);
        return next;
      });
      return;
    }
    setOptimistic((prev) => {
      const next = new Map(prev);
      for (const id of result.envioIds) {
        next.set(id, {
          choferId: result.choferId,
          choferNombre: result.choferNombre,
        });
      }
      return next;
    });
    setHiddenIds((prev) => {
      const next = new Set(prev);
      for (const id of result.envioIds) next.add(id);
      return next;
    });
  }

  if (envios.length === 0) {
    return (
      <div className="surface-muted flex flex-col items-center justify-center p-12 text-center">
        <p className="font-medium text-muted-foreground">No hay envíos</p>
        <p className="mt-1 text-sm text-muted-foreground/80">
          {filtrado
            ? "Ninguno coincide con estos filtros. Probá con otros o limpialos."
            : "Cargá uno nuevo o importá un Excel."}
        </p>
      </div>
    );
  }

  if (displayEnvios.length === 0) {
    return (
      <div className="surface-muted flex flex-col items-center justify-center p-12 text-center">
        <p className="font-medium text-muted-foreground">No hay envíos</p>
        <p className="mt-1 text-sm text-muted-foreground/80">
          Los seleccionados ya fueron asignados
        </p>
      </div>
    );
  }

  const showSelect = canWrite && selectableIds.length > 0;
  const selectionBar =
    selectedCount > 0 ? (
      <div
        className={cn(
          "fixed inset-x-3 z-50 rounded-2xl border border-border/80 bg-background/95 p-3 shadow-lg shadow-black/20 backdrop-blur-xl supports-[backdrop-filter]:bg-background/90",
          "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6 md:inset-x-auto md:left-1/2 md:w-full md:max-w-lg md:-translate-x-1/2",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium tabular-nums">
              {selectedCount} seleccionado{selectedCount === 1 ? "" : "s"}
            </p>
            {seleccion.ayuda ? (
              <p className="text-xs text-muted-foreground">{seleccion.resumen}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearSelection}
            >
              Limpiar
            </Button>
            {seleccion.asignar.visible ? (
              <Button
                type="button"
                size="sm"
                onClick={openBulkAsignar}
                disabled={!seleccion.asignar.habilitada}
                title={seleccion.asignar.motivo ?? undefined}
              >
                {selectedAllAsignados
                  ? "Reasignar / desasignar"
                  : "Asignar seleccionados"}
              </Button>
            ) : null}
            {seleccion.reprogramar.visible ? (
              <Button
                type="button"
                size="sm"
                variant={seleccion.asignar.habilitada ? "secondary" : "default"}
                onClick={openBulkReprogramar}
                disabled={!seleccion.reprogramar.habilitada}
                title={seleccion.reprogramar.motivo ?? undefined}
              >
                Reprogramar
              </Button>
            ) : null}
            {selectedAllPendientes ? (
              <AsignarAutomaticoButton
                envioIds={selectedRows.map((e) => e.id)}
                label="Auto"
              />
            ) : null}
          </div>
        </div>
        {seleccion.ayuda ? (
          <p
            className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-900 dark:text-amber-100"
            role="status"
          >
            {seleccion.ayuda}
          </p>
        ) : null}
      </div>
    ) : null;

  return (
    <>
      <div className={cn(selectedCount > 0 && "pb-44 md:pb-32")}>
        <ul className="surface-card divide-y overflow-hidden md:hidden">
          {displayEnvios.map((envio) => {
            const { barrio, calle } = envioLabels(envio);
            const selectable = showSelect && isBulkSelectable(envio);
            const checked = selectedIds.has(envio.id);

            return (
              <li key={envio.id} className="space-y-2.5 px-3 py-3">
                <div className="flex items-start gap-2">
                  {showSelect ? (
                    <Checkbox
                      checked={selectable ? checked : false}
                      disabled={!selectable}
                      onCheckedChange={(c) =>
                        selectable && toggleOne(envio.id, c === true)
                      }
                      aria-label={`Seleccionar ${barrio}`}
                      className="mt-1"
                    />
                  ) : null}
                  <EnvioDestino
                    barrio={barrio}
                    calle={calle}
                    envio={envio}
                    className="min-w-0 flex-1"
                  />
                  <EstadoAction
                    envio={envio}
                    barrio={barrio}
                    canWrite={canWrite}
                    onAssign={() => openAsignar(envio)}
                  />
                </div>
                <VerDetallesLink
                  envioId={envio.id}
                  volverQuery={listQuery}
                  className="w-full"
                />
              </li>
            );
          })}
        </ul>

        <div className="surface-card hidden overflow-hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                {showSelect ? (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelectableSelected}
                      onCheckedChange={(c) => toggleAll(c === true)}
                      aria-label="Seleccionar todos"
                    />
                  </TableHead>
                ) : null}
                <TableHead className="font-semibold">Destinatario</TableHead>
                <TableHead className="font-semibold">Cliente</TableHead>
                <TableHead className="font-semibold">Estado</TableHead>
                <TableHead className="font-semibold">Carga</TableHead>
                <TableHead className="w-[1%] font-semibold" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayEnvios.map((envio, i) => {
                const { barrio, calle } = envioLabels(envio);
                const selectable = showSelect && isBulkSelectable(envio);
                const checked = selectedIds.has(envio.id);

                return (
                  <TableRow
                    key={envio.id}
                    className={cn(
                      i % 2 === 0 ? "bg-background" : "bg-muted/20",
                      checked && "bg-primary/5",
                    )}
                  >
                    {showSelect ? (
                      <TableCell>
                        <Checkbox
                          checked={selectable ? checked : false}
                          disabled={!selectable}
                          onCheckedChange={(c) =>
                            selectable && toggleOne(envio.id, c === true)
                          }
                          aria-label={`Seleccionar ${barrio}`}
                        />
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <EnvioDestino barrio={barrio} calle={calle} envio={envio} />
                    </TableCell>
                    <TableCell>
                      {envio.tipoOrigen === "PARTICULAR" ||
                      envio.cliente.systemKey === "PARTICULARES" ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            Particular
                          </span>
                        </span>
                      ) : (
                        envio.cliente.nombre
                      )}
                    </TableCell>
                    <TableCell>
                      <EstadoAction
                        envio={envio}
                        barrio={barrio}
                        canWrite={canWrite}
                        onAssign={() => openAsignar(envio)}
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(envio.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <VerDetallesLink envioId={envio.id} volverQuery={listQuery} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {selectionBar}
      </div>

      <AsignarChoferEnvioDialog
        envio={asignarTarget}
        envioIds={bulkIds ?? undefined}
        choferes={choferes}
        open={asignarOpen}
        onOpenChange={handleAsignarOpenChange}
        onAssigned={handleAssigned}
        mode={bulkMode}
      />

      <ReprogramarEnviosDialog
        envios={selectedRows.map((e) => ({
          id: e.id,
          choferAnterior: e.choferAnterior ?? null,
        }))}
        choferes={choferes}
        open={reprogramarOpen}
        onOpenChange={setReprogramarOpen}
        onDone={clearSelection}
      />
    </>
  );
}
