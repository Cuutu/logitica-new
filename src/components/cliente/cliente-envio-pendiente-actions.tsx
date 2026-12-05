"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { VentanaTextField } from "@/components/envios/ventana-text-field";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import {
  cancelarEnvioPendienteCliente,
  updateEnvioPendienteCliente,
} from "@/app/cliente/actions";
import { toDatetimeLocalAr } from "@/lib/timezone-ar";
import { cn } from "@/lib/utils";

type EnvioEditable = {
  id: string;
  destinatario: string;
  telefono: string | null;
  email: string | null;
  direccion: string;
  localidad: string | null;
  notasEntrega: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
};

function EditarEnvioDialog({ envio }: { envio: EnvioEditable }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      // lat/lng solo vienen si se eligió una sugerencia del autocompletado.
      const latRaw = form.get("lat") as string;
      const lngRaw = form.get("lng") as string;
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;

      const result = await updateEnvioPendienteCliente({
        id: envio.id,
        destinatario: form.get("destinatario") as string,
        telefono: (form.get("telefono") as string) || undefined,
        email: (form.get("email") as string) || undefined,
        direccion: form.get("direccion") as string,
        localidad: (form.get("localidad") as string) || undefined,
        notasEntrega: (form.get("notasEntrega") as string) || undefined,
        ventanaDesde: (form.get("ventanaDesde") as string) || undefined,
        ventanaHasta: (form.get("ventanaHasta") as string) || undefined,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-10")}
      >
        <Pencil className="size-4" />
        Editar
      </DialogTrigger>
      {open ? (
        <FormDialogContent
          icon={<Pencil />}
          title="Editar envío"
          description="Si cambiás la dirección o la localidad, la volvemos a ubicar en el mapa."
          className="sm:max-w-xl"
        >
          <form onSubmit={handleSubmit}>
            <FormDialogBody>
              <div className="space-y-2">
                <FormFieldLabel htmlFor="edit-destinatario">
                  Destinatario *
                </FormFieldLabel>
                <Input
                  id="edit-destinatario"
                  name="destinatario"
                  required
                  defaultValue={envio.destinatario}
                  className="h-11"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="edit-telefono">Teléfono</FormFieldLabel>
                  <Input
                    id="edit-telefono"
                    name="telefono"
                    type="tel"
                    defaultValue={envio.telefono ?? ""}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="edit-email">Email</FormFieldLabel>
                  <Input
                    id="edit-email"
                    name="email"
                    type="email"
                    defaultValue={envio.email ?? ""}
                    className="h-11"
                    placeholder="avisos de entrega"
                  />
                </div>
              </div>

              <AddressAutocomplete
                id={`edit-direccion-${envio.id}`}
                label="Dirección *"
                defaultValue={envio.direccion}
                required
              />

              <div className="space-y-2">
                <FormFieldLabel htmlFor="edit-localidad">Localidad</FormFieldLabel>
                <Input
                  id="edit-localidad"
                  name="localidad"
                  defaultValue={envio.localidad ?? ""}
                  className="h-11"
                  placeholder="ej. CABA, Vicente López"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <VentanaTextField
                  id="edit-ventanaDesde"
                  name="ventanaDesde"
                  label="Ventana desde"
                  defaultValue={toDatetimeLocalAr(envio.ventanaDesde)}
                  placeholder="hoy 9:00"
                />
                <VentanaTextField
                  id="edit-ventanaHasta"
                  name="ventanaHasta"
                  label="Ventana hasta"
                  defaultValue={toDatetimeLocalAr(envio.ventanaHasta)}
                  placeholder="hoy 19:00"
                />
              </div>

              <div className="space-y-2">
                <FormFieldLabel htmlFor="edit-notas">Notas para el chofer</FormFieldLabel>
                <Textarea
                  id="edit-notas"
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
                Volver
              </Button>
              <Button type="submit" disabled={pending} className="min-w-[120px]">
                {pending ? "Guardando..." : "Guardar"}
              </Button>
            </FormDialogActions>
          </form>
        </FormDialogContent>
      ) : null}
    </Dialog>
  );
}

function CancelarEnvioDialog({ envioId }: { envioId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [pending, startTransition] = useTransition();

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelarEnvioPendienteCliente({
        id: envioId,
        motivo: motivo.trim() || undefined,
      });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Envío cancelado");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setMotivo("");
      }}
    >
      <DialogTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "min-h-10 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive",
        )}
      >
        <Ban className="size-4" />
        Cancelar envío
      </DialogTrigger>
      {open ? (
        <FormDialogContent
          icon={<Ban />}
          tone="destructive"
          title="¿Cancelar este envío?"
          description="La logística ya no lo va a repartir. No se puede deshacer: si lo necesitás de nuevo, cargalo otra vez."
        >
          <FormDialogBody>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="cancelar-motivo">Motivo (opcional)</FormFieldLabel>
              <Textarea
                id="cancelar-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={2}
                maxLength={300}
                className="resize-none"
                placeholder="ej. el comprador canceló la compra"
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
              Volver
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleCancel}
              disabled={pending}
            >
              {pending ? "Cancelando..." : "Cancelar envío"}
            </Button>
          </FormDialogActions>
        </FormDialogContent>
      ) : null}
    </Dialog>
  );
}

/** Editar / cancelar mientras el envío está pendiente y sin ruta. */
export function ClienteEnvioPendienteActions({
  envio,
  cancelacionBloqueada,
}: {
  envio: EnvioEditable;
  /** Motivo por el que no se puede cancelar desde acá (ej. pedido de Tiendanube). */
  cancelacionBloqueada?: string | null;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <EditarEnvioDialog envio={envio} />
        {cancelacionBloqueada ? null : (
          <CancelarEnvioDialog envioId={envio.id} />
        )}
      </div>
      {cancelacionBloqueada ? (
        <p className="text-xs text-muted-foreground">{cancelacionBloqueada}</p>
      ) : null}
    </div>
  );
}
