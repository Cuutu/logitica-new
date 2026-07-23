"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { updateLogisticaDeposito } from "@/app/admin/actions";
import type { DepositoLogistica } from "@/lib/logistica-deposito";
import { cn } from "@/lib/utils";

export const rutasHeaderActionClass = cn(
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-all touch-manipulation",
  "border-border/70 bg-card/80 text-foreground shadow-sm backdrop-blur-sm",
  "hover:border-primary/35 hover:bg-primary/5 active:scale-[0.98]",
  "disabled:pointer-events-none disabled:opacity-50",
);

export function rutasHeaderActionActive(active: boolean) {
  return cn(
    rutasHeaderActionClass,
    active &&
      "border-primary/45 bg-primary/12 text-primary shadow-[0_0_0_1px_rgba(5,186,117,0.12)]",
  );
}

export function DepositoConfigSheet({
  deposito,
}: {
  deposito: DepositoLogistica;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const direccion = String(form.get("direccion") ?? "");
    const lat = Number(form.get("lat"));
    const lng = Number(form.get("lng"));

    startTransition(async () => {
      const result = await updateLogisticaDeposito({ direccion, lat, lng });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Depósito guardado");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          rutasHeaderActionClass,
          !deposito.configured &&
            "border-primary/35 bg-primary/8 text-primary hover:bg-primary/12",
        )}
      >
        <Warehouse className="size-4 shrink-0 opacity-90" aria-hidden />
        <span className="truncate">Depósito</span>
        {!deposito.configured ? (
          <span
            className="size-1.5 shrink-0 rounded-full bg-primary"
            aria-hidden
          />
        ) : null}
      </DialogTrigger>

      <DialogContent
        className="flex max-h-[min(85dvh,480px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton
      >
        <DialogHeader className="shrink-0 border-b border-border/60 bg-gradient-to-br from-primary/[0.08] via-card to-card px-5 py-4 pr-12 text-left">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Warehouse className="size-4" aria-hidden />
            </span>
            <DialogTitle className="text-lg font-semibold tracking-tight">
              Depósito
            </DialogTitle>
          </div>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            <AddressAutocomplete
              name="direccion"
              label="Dirección *"
              defaultValue={deposito.direccion ?? ""}
              defaultLat={deposito.configured ? deposito.lat : undefined}
              defaultLng={deposito.configured ? deposito.lng : undefined}
              required
              placeholder="Buscá calle, número, barrio…"
            />
          </div>

          <div className="flex shrink-0 gap-2 border-t border-border/60 bg-muted/20 p-4">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 rounded-xl"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-11 flex-1 rounded-xl shadow-sm shadow-primary/15"
              disabled={pending}
            >
              {pending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
