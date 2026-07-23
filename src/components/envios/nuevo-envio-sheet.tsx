"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PackagePlus } from "lucide-react";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { VentanaTextField } from "@/components/envios/ventana-text-field";
import {
  ZonaSelectField,
  type ZonaOption,
} from "@/components/envios/zona-select-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import { createEnvio } from "@/app/admin/envios/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Cliente = { id: string; nombre: string };

export function NuevoEnvioSheet({
  clientes,
  zonas = [],
  triggerClassName,
  triggerLabel = "Nuevo envío",
  open: openProp,
  onOpenChange: onOpenChangeProp,
  hideTrigger = false,
}: {
  clientes: Cliente[];
  zonas?: ZonaOption[];
  triggerClassName?: string;
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const [clienteId, setClienteId] = useState("");
  const [zonaId, setZonaId] = useState<string | null>(null);
  const [zonaManual, setZonaManual] = useState(false);
  const [pending, startTransition] = useTransition();

  function resetForm() {
    setClienteId("");
    setZonaId(null);
    setZonaManual(false);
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
        zonaId: zonaManual ? zonaId : null,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Envío creado");
      handleOpenChange(false);
      resetForm();
      formEl.reset();
    });
  }

  function handleOpenChange(next: boolean) {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChangeProp?.(next);
    if (!next) resetForm();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {!hideTrigger ? (
        <DialogTrigger className={cn(buttonVariants(), triggerClassName)}>
          {triggerLabel}
        </DialogTrigger>
      ) : null}

      <FormDialogContent
        icon={<PackagePlus />}
        title="Nuevo envío"
        description="Buscá la dirección con Google Maps. Se guarda con coordenadas."
        className="sm:max-w-xl"
      >
        <form onSubmit={handleSubmit}>
          <FormDialogBody>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="clienteId">Cliente *</FormFieldLabel>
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
                <FormFieldLabel htmlFor="destinatario">
                  Destinatario *
                </FormFieldLabel>
                <Input
                  id="destinatario"
                  name="destinatario"
                  required
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <FormFieldLabel htmlFor="telefono">Teléfono</FormFieldLabel>
                <Input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <FormFieldLabel htmlFor="email">Email</FormFieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className="h-11"
                  placeholder="avisos de entrega"
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <AddressAutocomplete
                  id="direccion-nuevo"
                  defaultValue=""
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <ZonaSelectField
                  zonas={zonas}
                  value={zonaId}
                  zonaManual={zonaManual}
                  onChange={(id, manual) => {
                    setZonaId(id);
                    setZonaManual(manual);
                  }}
                />
              </div>
            </div>

            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ventana horaria (hora Argentina)
              </p>
              <p className="mb-3 text-xs text-muted-foreground">
                El chofer ve el límite en la app. 15 min antes del “Hasta”, si no
                entregó, le llega una alerta push.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <VentanaTextField
                  id="ventanaDesde"
                  name="ventanaDesde"
                  label="Desde"
                  placeholder="hoy 9:00"
                />
                <VentanaTextField
                  id="ventanaHasta"
                  name="ventanaHasta"
                  label="Hasta (límite)"
                  placeholder="hoy 19:00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <FormFieldLabel htmlFor="notasEntrega">
                Notas de entrega
              </FormFieldLabel>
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
          </FormDialogBody>

          <FormDialogActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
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
          </FormDialogActions>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}
