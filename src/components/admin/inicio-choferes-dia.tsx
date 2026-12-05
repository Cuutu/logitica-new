"use client";

import { useState } from "react";
import Link from "next/link";
import { Phone, Truck, MapPin, ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChoferDiaResumen } from "@/lib/admin-choferes-dia";
import {
  ESTADO_RUTA_PILL_CLASS,
  estadoRutaLabel,
  estadoRutasChofer,
} from "@/lib/asignacion/estado-ruta";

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
  chofer: ChoferDiaResumen;
  onOpen: () => void;
}) {
  const estado = estadoRutasChofer(chofer) ?? "PLANIFICADA";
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
                ESTADO_RUTA_PILL_CLASS[estado],
              )}
            >
              {estadoRutaLabel(estado)}
            </span>
          </div>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {chofer.entregados}/{chofer.total} entregados
            {chofer.fallidos > 0 ? ` · ${chofer.fallidos} fallidos` : ""}
            {chofer.enCamino > 0 ? ` · ${chofer.enCamino} en camino` : ""}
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

function ChoferDetailModal({
  chofer,
  open,
  onOpenChange,
}: {
  chofer: ChoferDiaResumen | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!chofer) return null;

  const estado = estadoRutasChofer(chofer) ?? "PLANIFICADA";
  const primaryRutaId =
    chofer.rutas.find((r) => r.estado === "EN_CURSO")?.id ??
    chofer.rutas[0]?.id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton
      >
        <DialogHeader className="space-y-2.5 border-b border-border/60 px-4 pb-3 pt-4 text-left">
          <div className="flex items-center gap-3 pr-8">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Truck className="size-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-semibold tracking-tight">
                  {chofer.nombre}
                </DialogTitle>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    ESTADO_RUTA_PILL_CLASS[estado],
                  )}
                >
                  {estadoRutaLabel(estado)}
                </span>
              </div>
              <DialogDescription className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                {chofer.entregados}/{chofer.total} entregados · {chofer.progress}%
              </DialogDescription>
            </div>
            {chofer.telefono ? (
              <a
                href={`tel:${chofer.telefono}`}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground/80 transition-colors hover:bg-primary/10 hover:text-primary"
                aria-label={`Llamar a ${chofer.nombre}`}
              >
                <Phone className="size-4" aria-hidden />
              </a>
            ) : null}
          </div>
          <ProgressBar pct={chofer.progress} />
        </DialogHeader>

        <div className="max-h-[min(60vh,460px)] space-y-3.5 overflow-y-auto px-4 py-3.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-border/60 bg-muted/35 px-2 py-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Entregados
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {chofer.entregados}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/35 px-2 py-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                En camino
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {chofer.enCamino}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/35 px-2 py-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Fallidos
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
                {chofer.fallidos}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Paradas ({chofer.paradas.length})
            </h3>
            {chofer.paradas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin paradas</p>
            ) : (
              <ul className="space-y-1">
                {chofer.paradas.map((p, i) => (
                  <li key={p.id}>
                    <Link
                      href={`/admin/envios/${p.id}`}
                      className="flex items-center gap-2.5 rounded-xl bg-muted/25 px-3 py-2 transition-colors hover:bg-muted/50 active:bg-muted/60"
                      onClick={() => onOpenChange(false)}
                      prefetch={false}
                    >
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold tabular-nums text-muted-foreground">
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
                          <MapPin className="mt-0.5 size-3 shrink-0 opacity-70" />
                          <span className="line-clamp-1">{p.direccion}</span>
                        </span>
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground/50"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div
          className={cn(
            "grid gap-2 border-t border-border/60 px-4 py-3",
            primaryRutaId ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          {primaryRutaId ? (
            <Link
              href={`/admin/rutas/${primaryRutaId}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-11 text-sm font-semibold",
              )}
              onClick={() => onOpenChange(false)}
              prefetch={false}
            >
              Ver ruta
            </Link>
          ) : null}
          <Link
            href={`/admin/choferes/${chofer.choferId}`}
            className={cn(buttonVariants(), "h-11 text-sm font-semibold")}
            onClick={() => onOpenChange(false)}
            prefetch={false}
          >
            Ver chofer
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function InicioChoferesDia({
  choferes,
}: {
  choferes: ChoferDiaResumen[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = choferes.find((c) => c.choferId === selectedId) ?? null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <Truck className="size-3.5" />
          Choferes hoy ({choferes.length})
        </h2>
        <Link
          href="/admin/rutas?mapa=1"
          className="text-xs font-medium text-primary hover:underline"
        >
          Ver mapa
        </Link>
      </div>

      {choferes.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            Nadie con ruta asignada hoy.
          </p>
          <Link
            href="/admin/rutas"
            className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
          >
            Armar rutas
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
        </ul>
      )}

      <ChoferDetailModal
        chofer={selected}
        open={selectedId != null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />
    </section>
  );
}
