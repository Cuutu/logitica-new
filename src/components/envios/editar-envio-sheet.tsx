"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { VentanaTextField } from "@/components/envios/ventana-text-field";
import {
  ZonaSelectField,
  type ZonaOption,
} from "@/components/envios/zona-select-field";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import { updateEnvio } from "@/app/admin/envios/detail-actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toDatetimeLocalAr } from "@/lib/timezone-ar";

type Envio = {
  id: string;
  destinatario: string;
  telefono: string | null;
  email: string | null;
  direccion: string;
  notasEntrega: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  estado: string;
  zonaId?: string | null;
  zonaManual?: boolean;
};

export function EditarEnvioSheet({
  envio,
  zonas = [],
}: {
  envio: Envio;
  zonas?: ZonaOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [zonaId, setZonaId] = useState<string | null>(envio.zonaId ?? null);
  const [zonaManual, setZonaManual] = useState(envio.zonaManual ?? false);

  if (envio.estado === "ENTREGADO") return null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const latRaw = form.get("lat") as string;
      const lngRaw = form.get("lng") as string;
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;

      const result = await updateEnvio({
        id: envio.id,
        destinatario: form.get("destinatario") as string,
        telefono: (form.get("telefono") as string) || undefined,
        email: (form.get("email") as string) || undefined,
        direccion: form.get("direccion") as string,
        notasEntrega: (form.get("notasEntrega") as string) || undefined,
        ventanaDesde: (form.get("ventanaDesde") as string) || undefined,
        ventanaHasta: (form.get("ventanaHasta") as string) || undefined,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        zonaId,
        zonaManual,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Envío actualizado");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setZonaId(envio.zonaId ?? null);
            setZonaManual(envio.zonaManual ?? false);
          }
        }}
      >
        <DialogTrigger
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Editar
        </DialogTrigger>

        {open ? (
        <FormDialogContent
          icon={<Pencil />}
          title="Editar envío"
          description="Si cambiás la dirección, se vuelve a geocodificar."
          className="sm:max-w-xl"
        >
          <form onSubmit={handleSubmit}>
            <FormDialogBody>
              <div className="space-y-2">
                <FormFieldLabel htmlFor="destinatario">
                  Destinatario *
                </FormFieldLabel>
                <Input
                  id="destinatario"
                  name="destinatario"
                  required
                  defaultValue={envio.destinatario}
                  className="h-11"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="telefono">Teléfono</FormFieldLabel>
                  <Input
                    id="telefono"
                    name="telefono"
                    type="tel"
                    defaultValue={envio.telefono ?? ""}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="email">Email</FormFieldLabel>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    defaultValue={envio.email ?? ""}
                    className="h-11"
                  />
                </div>
              </div>

              <AddressAutocomplete
                id={`direccion-${envio.id}`}
                label="Dirección *"
                defaultValue={envio.direccion}
                required
              />

              <ZonaSelectField
                zonas={zonas}
                value={zonaId}
                zonaManual={zonaManual}
                onChange={(id, manual) => {
                  setZonaId(id);
                  setZonaManual(manual);
                }}
              />

              <div className="rounded-xl border bg-muted/30 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ventana horaria (hora Argentina)
                </p>
                <p className="mb-3 text-xs text-muted-foreground">
                  El chofer ve el límite. 15 min antes del “Hasta”, si no
                  entregó, recibe alerta push.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <VentanaTextField
                    id="ventanaDesde"
                    name="ventanaDesde"
                    label="Desde"
                    defaultValue={toDatetimeLocalAr(envio.ventanaDesde)}
                    placeholder="hoy 9:00"
                  />
                  <VentanaTextField
                    id="ventanaHasta"
                    name="ventanaHasta"
                    label="Hasta (límite)"
                    defaultValue={toDatetimeLocalAr(envio.ventanaHasta)}
                    placeholder="hoy 19:00"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <FormFieldLabel htmlFor="notasEntrega">Notas</FormFieldLabel>
                <Textarea
                  id="notasEntrega"
                  name="notasEntrega"
                  defaultValue={envio.notasEntrega ?? ""}
                  rows={2}
                  className="resize-none"
                />
              </div>
            </FormDialogBody>

            <FormDialogActions>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={pending} className="min-w-[120px]">
                {pending ? "Guardando..." : "Guardar"}
              </Button>
            </FormDialogActions>
          </form>
        </FormDialogContent>
        ) : null}
      </Dialog>
    </AdminWriteOnly>
  );
}
