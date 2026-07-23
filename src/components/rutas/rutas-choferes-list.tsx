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
import { envioBarrioLabel, envioCalleLabel } from "@/lib/envio/barrio";
import type { ChoferRutaHoy } from "@/lib/admin-choferes-dia";
import { cn } from "@/lib/utils";

type EnvioPendiente = {
  id: string;
  direccion: string;
  barrio: string | null;
  localidad: string | null;
  zona: { nombre: string } | null;
};

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="mt-2.5 flex items-center gap-3">
      <div
        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            pct >= 80
              ? "bg-primary"
              : pct >= 40
                ? "bg-amber-500"
                : "bg-primary/80",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 text-sm font-bold tabular-nums">{pct}%</span>
    </div>
  );
}

function ChoferConRuta({ chofer }: { chofer: ChoferRutaHoy }) {
  const href = chofer.primaryRutaId
    ? `/admin/rutas/${chofer.primaryRutaId}`
    : "/admin/rutas";

  return (
    <Link
      href={href}
      className="surface-card flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Truck className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{chofer.nombre}</p>
          <Badge
            variant={chofer.enCurso ? "default" : "secondary"}
            className="text-[10px]"
          >
            {chofer.enCurso ? "En curso" : "Finalizada"}
          </Badge>
        </div>
        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
          {chofer.entregados}/{chofer.total} entregados
          {chofer.enCamino > 0 ? ` · ${chofer.enCamino} en camino` : ""}
        </p>
        <ProgressBar pct={chofer.progress} />
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function AsignarEnviosDialog({
  chofer,
  envios,
  open,
  onOpenChange,
}: {
  chofer: ChoferRutaHoy;
  envios: EnvioPendiente[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `${result.count} envío${result.count === 1 ? "" : "s"} asignado${result.count === 1 ? "" : "s"}`,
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
      <DialogContent className="flex max-h-[min(85dvh,560px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md" showCloseButton>
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
          <DialogTitle>Asignar a {chofer.nombre}</DialogTitle>
          <DialogDescription>
            Elegí envíos pendientes para agregar a su ruta de hoy.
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
                        <span className="block text-sm font-medium">{barrio}</span>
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

        <div className="shrink-0 flex gap-2 border-t p-3">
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
}: {
  chofer: ChoferRutaHoy;
  envios: EnvioPendiente[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="surface-card flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/30"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Truck className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{chofer.nombre}</p>
          <p className="text-xs text-muted-foreground">Sin paradas</p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>

      <AsignarEnviosDialog
        chofer={chofer}
        envios={envios}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export function RutasChoferesList({
  choferes,
  enviosPendientes,
}: {
  choferes: ChoferRutaHoy[];
  enviosPendientes: EnvioPendiente[];
}) {
  const conParadas = choferes.filter((c) => !c.sinRuta);

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Choferes hoy ({conParadas.length}/{choferes.length})
      </h2>

      <ul className="space-y-2">
        {choferes.length === 0 ? (
          <li className="surface-muted rounded-xl p-8 text-center text-sm text-muted-foreground">
            No hay choferes activos.
          </li>
        ) : (
          choferes.map((chofer) => (
            <li key={chofer.choferId}>
              {chofer.sinRuta ? (
                <ChoferSinRuta chofer={chofer} envios={enviosPendientes} />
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
