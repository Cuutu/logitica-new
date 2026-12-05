"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { asignarEnviosAChofer } from "@/app/admin/envios/actions";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import type { DiaPlan } from "@/lib/asignacion/dia-plan";
import { envioBarrioLabel, envioCalleLabel } from "@/lib/envio/barrio";
import type { ChoferRutaHoy } from "@/lib/admin-choferes-dia";
import { cn } from "@/lib/utils";
import {
  ESTADO_RUTA_PILL_CLASS,
  estadoRutaLabel,
  estadoRutasChofer,
} from "@/lib/asignacion/estado-ruta";

type EnvioPendiente = {
  id: string;
  direccion: string;
  barrio: string | null;
  localidad: string | null;
  zona: { nombre: string } | null;
};

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-emerald-950/80"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      <span className="w-9 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
        {pct}%
      </span>
    </div>
  );
}

function estadoBadge(chofer: ChoferRutaHoy): {
  label: string;
  className: string;
} | null {
  if (chofer.sinRuta) return null;
  const estado = estadoRutasChofer(chofer);
  if (!estado) return null;
  return {
    label: estadoRutaLabel(estado),
    className: cn("border-transparent", ESTADO_RUTA_PILL_CLASS[estado]),
  };
}

function progressLabel(chofer: ChoferRutaHoy) {
  const n = chofer.entregados;
  const unit = n === 1 ? "entregado" : "entregados";
  return `${n} de ${chofer.total} ${unit}`;
}

function ChoferConRuta({ chofer }: { chofer: ChoferRutaHoy }) {
  const href = chofer.primaryRutaId
    ? `/admin/rutas/${chofer.primaryRutaId}`
    : "/admin/rutas";
  const badge = estadoBadge(chofer);

  return (
    <Link
      href={href}
      className="surface-card group flex flex-col gap-3 rounded-2xl px-4 py-3.5 transition-colors hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 md:flex-row md:items-center md:gap-5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 md:max-w-[280px] md:flex-none lg:max-w-[320px]">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Truck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold text-foreground">
              {chofer.nombre}
            </p>
            {badge ? (
              <Badge
                variant="secondary"
                className={cn("text-[10px] font-medium", badge.className)}
              >
                {badge.label}
              </Badge>
            ) : null}
          </div>
          {chofer.pendientes > 0 ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {chofer.pendientes} pendiente
              {chofer.pendientes === 1 ? "" : "s"}
              {chofer.enCamino > 0
                ? ` · ${chofer.enCamino} en camino`
                : ""}
            </p>
          ) : chofer.enCamino > 0 ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {chofer.enCamino} en camino
            </p>
          ) : null}
        </div>
      </div>

      <div className="min-w-0 flex-1 pl-[3.25rem] md:pl-0">
        <p className="text-xs tabular-nums text-muted-foreground">
          {progressLabel(chofer)}
        </p>
        <div className="mt-1.5">
          <ProgressBar pct={chofer.progress} />
        </div>
      </div>

      <ChevronRight
        className="hidden size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 md:block"
        aria-hidden
      />
    </Link>
  );
}

function AsignarEnviosDialog({
  chofer,
  envios,
  open,
  onOpenChange,
  dia,
  diaFrase,
}: {
  chofer: ChoferRutaHoy;
  envios: EnvioPendiente[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dia: DiaPlan;
  diaFrase: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleAssign() {
    if (selected.length === 0) {
      toast.error("Elegí al menos un envío");
      return;
    }

    startTransition(async () => {
      const result = await asignarEnviosAChofer({
        choferId: chofer.choferId,
        envioIds: selected,
        dia,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `${result.count} envío${result.count === 1 ? "" : "s"} asignado${result.count === 1 ? "" : "s"}${dia === "manana" ? ` para ${diaFrase}` : ""}`,
      );
      setSelected([]);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setSelected([]);
      }}
    >
      <DialogContent
        className="flex max-h-[min(85dvh,560px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton
      >
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
          <DialogTitle>Asignar a {chofer.nombre}</DialogTitle>
          <DialogDescription>
            Elegí envíos pendientes para agregar a su ruta de {diaFrase}.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {envios.length === 0 ? (
            <p className="px-1 py-8 text-center text-sm text-muted-foreground">
              No hay envíos pendientes sin asignar.
            </p>
          ) : (
            <ul className="space-y-2">
              {envios.map((envio) => {
                const barrio = envioBarrioLabel(
                  envio.direccion,
                  envio.zona?.nombre,
                  envio,
                );
                const calle = envioCalleLabel(envio.direccion);
                return (
                  <li key={envio.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 p-3 transition-colors hover:bg-muted/30">
                      <Checkbox
                        checked={selected.includes(envio.id)}
                        onCheckedChange={() => toggle(envio.id)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          {barrio}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {calle}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 gap-2 border-t p-3">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="h-11 flex-1"
            disabled={pending || envios.length === 0}
            onClick={handleAssign}
          >
            {pending ? "Guardando..." : "Asignar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChoferSinRuta({
  chofer,
  envios,
  dia,
  diaFrase,
}: {
  chofer: ChoferRutaHoy;
  envios: EnvioPendiente[];
  dia: DiaPlan;
  diaFrase: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="surface-card flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground">
          <Truck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">{chofer.nombre}</p>
          <p className="text-xs text-muted-foreground">
            Sin ruta para {diaFrase}
          </p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>

      <AsignarEnviosDialog
        chofer={chofer}
        envios={envios}
        open={open}
        onOpenChange={setOpen}
        dia={dia}
        diaFrase={diaFrase}
      />
    </>
  );
}

function sectionSubtitle(conRuta: number, total: number) {
  if (total === 0) return "Sin choferes asignados";
  if (conRuta === 0) return "Sin choferes con ruta asignada";
  return `${conRuta} de ${total} con ruta asignada`;
}

export function RutasChoferesList({
  choferes,
  enviosPendientes,
  dia = "hoy",
  diaFrase = "hoy",
}: {
  choferes: ChoferRutaHoy[];
  enviosPendientes: EnvioPendiente[];
  /** Día que se muestra / para el que se asigna. */
  dia?: DiaPlan;
  /** "hoy" / "mañana (vie 5/12)" */
  diaFrase?: string;
}) {
  const conParadas = choferes.filter((c) => !c.sinRuta);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Choferes de {diaFrase}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sectionSubtitle(conParadas.length, choferes.length)}
          </p>
        </div>
        {enviosPendientes.length > 0 ? (
          <AsignarAutomaticoButton defaultDia={dia} />
        ) : null}
      </div>

      <ul className="space-y-2">
        {choferes.length === 0 ? (
          <li className="surface-muted rounded-2xl p-8 text-center text-sm text-muted-foreground">
            No hay choferes activos.
          </li>
        ) : (
          choferes.map((chofer) => (
            <li key={chofer.choferId}>
              {chofer.sinRuta ? (
                <ChoferSinRuta
                  chofer={chofer}
                  envios={enviosPendientes}
                  dia={dia}
                  diaFrase={diaFrase}
                />
              ) : (
                <ChoferConRuta chofer={chofer} />
              )}
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
