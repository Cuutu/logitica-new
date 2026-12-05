"use client";

import { useState } from "react";
import Link from "next/link";
import { Package, Truck, MapPin, Inbox } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import {
  FormDialogBody,
  FormDialogContent,
  FormDialogActions,
} from "@/components/admin/form-dialog";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioNumeroBadge } from "@/components/cliente/envio-codigo-actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  ClienteChoferPaquetesHoy,
  ClientePaqueteHoy,
} from "@/lib/cliente-paquetes-hoy";
import { ESTADO_RUTAS_CHOFER_LABEL } from "@/lib/cliente-rutas-estado";

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-muted"
      role="presentation"
    >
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

function ChoferRow({
  chofer,
  onOpen,
}: {
  chofer: ClienteChoferPaquetesHoy;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-xl border border-border/80 p-3.5 text-left transition-colors hover:bg-muted/40 active:bg-muted/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium">{chofer.nombre}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                chofer.estadoRutas === "EN_CAMINO"
                  ? "bg-primary/10 text-primary"
                  : chofer.estadoRutas === "PLANIFICADA"
                    ? "bg-blue-500/10 text-blue-600 dark:text-blue-300"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {ESTADO_RUTAS_CHOFER_LABEL[chofer.estadoRutas]}
            </span>
          </div>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {chofer.entregados}/{chofer.total} entregados
            {chofer.fallidos > 0 ? ` · ${chofer.fallidos} fallidos` : ""}
            {chofer.enCamino > 0 ? ` · ${chofer.enCamino} en camino` : ""}
            {chofer.pendientes > 0
              ? ` · ${chofer.pendientes} pendiente${chofer.pendientes === 1 ? "" : "s"}`
              : ""}
          </p>
        </div>
        <span className="shrink-0 text-lg font-bold tabular-nums">
          {chofer.progress}%
        </span>
      </div>
      <div className="mt-2.5">
        <ProgressBar pct={chofer.progress} />
      </div>
    </button>
  );
}

function PaquetesList({
  paquetes,
  onNavigate,
}: {
  paquetes: ClientePaqueteHoy[];
  onNavigate?: () => void;
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border">
      {paquetes.map((p, i) => (
        <li key={p.id}>
          <Link
            href={`/cliente/envios/${p.id}`}
            className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-muted/40"
            onClick={onNavigate}
          >
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold tabular-nums text-muted-foreground">
              {p.orden ?? i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium">
                  {p.destinatario}
                </span>
                <EstadoBadge estado={p.estado} />
              </span>
              <span className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
                <MapPin className="mt-0.5 size-3 shrink-0" />
                <span className="line-clamp-2">{p.direccion}</span>
              </span>
              <span className="mt-1 block">
                <EnvioNumeroBadge codigo={p.codigo} stopPropagation />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ChoferDetailModal({
  chofer,
  open,
  onOpenChange,
}: {
  chofer: ClienteChoferPaquetesHoy | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!chofer) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <FormDialogContent
        icon={<Truck />}
        title={chofer.nombre}
        description={`${chofer.entregados} de ${chofer.total} entregados · ${chofer.progress}%`}
        className="sm:max-w-lg"
        showCloseButton
      >
        <FormDialogBody className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-muted/40 px-3 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Entregados
              </p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {chofer.entregados}
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 px-3 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                En camino
              </p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {chofer.enCamino}
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 px-3 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Fallidos
              </p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
                {chofer.fallidos}
              </p>
            </div>
          </div>

          <ProgressBar pct={chofer.progress} />

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Tus paquetes ({chofer.paquetes.length})
            </h3>
            <PaquetesList
              paquetes={chofer.paquetes}
              onNavigate={() => onOpenChange(false)}
            />
          </div>
        </FormDialogBody>

        <FormDialogActions>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            onClick={() => onOpenChange(false)}
          >
            Cerrar
          </button>
        </FormDialogActions>
      </FormDialogContent>
    </Dialog>
  );
}

export function ClientePaquetesHoy({
  choferes,
  sinAsignar,
}: {
  choferes: ClienteChoferPaquetesHoy[];
  sinAsignar: ClientePaqueteHoy[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sinAsignarOpen, setSinAsignarOpen] = useState(false);
  const selected = choferes.find((c) => c.choferId === selectedId) ?? null;
  const totalHoy =
    choferes.reduce((a, c) => a + c.total, 0) + sinAsignar.length;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Package className="size-3.5" />
        Tus paquetes hoy ({totalHoy})
      </h2>

      {choferes.length === 0 && sinAsignar.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            Hoy no hay paquetes tuyos en ruta.
          </p>
          <Link
            href="/cliente/nuevo"
            className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
          >
            Cargar un envío
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {choferes.map((c) => (
            <li key={c.choferId}>
              <ChoferRow
                chofer={c}
                onOpen={() => setSelectedId(c.choferId)}
              />
            </li>
          ))}

          {sinAsignar.length > 0 ? (
            <li>
              <button
                type="button"
                onClick={() => setSinAsignarOpen(true)}
                className="w-full rounded-xl border border-dashed border-border/80 p-3.5 text-left transition-colors hover:bg-muted/40 active:bg-muted/60"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <Inbox className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">Sin asignar</span>
                    <span className="block text-xs text-muted-foreground">
                      {sinAsignar.length} paquete
                      {sinAsignar.length === 1 ? "" : "s"} esperando ruta
                    </span>
                  </span>
                </div>
              </button>
            </li>
          ) : null}
        </ul>
      )}

      <ChoferDetailModal
        chofer={selected}
        open={selectedId != null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />

      <Dialog open={sinAsignarOpen} onOpenChange={setSinAsignarOpen}>
        <FormDialogContent
          icon={<Inbox />}
          title="Sin asignar"
          description="Pendientes de que la logística los ponga en ruta."
          className="sm:max-w-lg"
          showCloseButton
        >
          <FormDialogBody>
            <PaquetesList
              paquetes={sinAsignar}
              onNavigate={() => setSinAsignarOpen(false)}
            />
          </FormDialogBody>
          <FormDialogActions>
            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline" }))}
              onClick={() => setSinAsignarOpen(false)}
            >
              Cerrar
            </button>
          </FormDialogActions>
        </FormDialogContent>
      </Dialog>
    </section>
  );
}
