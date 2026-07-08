"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PackagePlus } from "lucide-react";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createEnvio } from "@/app/admin/envios/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Cliente = { id: string; nombre: string };

export function NuevoEnvioSheet({ clientes }: { clientes: Cliente[] }) {
  const [open, setOpen] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [pending, startTransition] = useTransition();

  function resetForm() {
    setClienteId("");
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);

    if (!clienteId) {
      toast.error("Seleccioná un cliente");
      return;
    }

    startTransition(async () => {
      const latRaw = form.get("lat") as string;
      const lngRaw = form.get("lng") as string;
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;

      const result = await createEnvio({
        clienteId,
        destinatario: form.get("destinatario") as string,
        telefono: (form.get("telefono") as string) || undefined,
        email: (form.get("email") as string) || undefined,
        direccion: form.get("direccion") as string,
        notasEntrega: (form.get("notasEntrega") as string) || undefined,
        ventanaDesde: (form.get("ventanaDesde") as string) || undefined,
        ventanaHasta: (form.get("ventanaHasta") as string) || undefined,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Envío creado");
      setOpen(false);
      resetForm();
      formEl.reset();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <DialogTrigger className={cn(buttonVariants())}>
        Nuevo envío
      </DialogTrigger>
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-xl"
        showCloseButton={false}
      >
        <div className="border-b bg-gradient-to-br from-primary/12 via-primary/5 to-transparent px-6 pb-5 pt-6">
          <DialogHeader className="gap-3 text-left">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
                <PackagePlus className="size-5" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-semibold">
                  Nuevo envío
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed">
                  Carga manual. La dirección se geocodifica al guardar.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[min(70vh,640px)] overflow-y-auto px-6 py-5">
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="clienteId" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cliente *
              </Label>
              <Select
                value={clienteId}
                onValueChange={(v) => setClienteId(v ?? "")}
                required
                items={clientes.map((c) => ({
                  value: c.id,
                  label: c.nombre,
                }))}
              >
                <SelectTrigger id="clienteId" className="h-11 w-full">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="destinatario" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Destinatario *
                </Label>
                <Input id="destinatario" name="destinatario" required className="h-11" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telefono" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Teléfono
                </Label>
                <Input id="telefono" name="telefono" type="tel" className="h-11" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Email
                </Label>
                <Input id="email" name="email" type="email" autoComplete="email" className="h-11" placeholder="avisos de entrega" />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <AddressAutocomplete
                  id="direccion-nuevo"
                  defaultValue=""
                  required
                />
              </div>
            </div>

            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ventana horaria
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="ventanaDesde" className="text-sm">
                    Desde
                  </Label>
                  <Input
                    id="ventanaDesde"
                    name="ventanaDesde"
                    type="datetime-local"
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ventanaHasta" className="text-sm">
                    Hasta
                  </Label>
                  <Input
                    id="ventanaHasta"
                    name="ventanaHasta"
                    type="datetime-local"
                    className="h-10"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notasEntrega" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Notas de entrega
              </Label>
              <Textarea
                id="notasEntrega"
                name="notasEntrega"
                rows={2}
                placeholder="Instrucciones para el chofer"
                className="resize-none"
              />
            </div>

            {clientes.length === 0 && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Creá un cliente primero en /admin/clientes
              </p>
            )}
          </div>

          <DialogFooter className="mt-6 gap-2 border-t bg-muted/20 px-0 pb-0 pt-4 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={pending || clientes.length === 0}
              className="min-w-[120px]"
            >
              {pending ? "Guardando..." : "Crear envío"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
