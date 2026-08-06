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
type TipoEnvio = "CLIENTE" | "PARTICULAR";

const MEDIOS = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "MERCADO_PAGO", label: "Mercado Pago" },
  { value: "TARJETA", label: "Tarjeta" },
  { value: "OTRO", label: "Otro" },
] as const;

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
  const [tipoOrigen, setTipoOrigen] = useState<TipoEnvio>("CLIENTE");
  const [clienteId, setClienteId] = useState("");
  const [pagador, setPagador] = useState<"REMITENTE" | "DESTINATARIO">(
    "DESTINATARIO",
  );
  const [medioPrevisto, setMedioPrevisto] = useState<string>("");
  const [zonaId, setZonaId] = useState<string | null>(null);
  const [zonaManual, setZonaManual] = useState(false);
  const [pending, startTransition] = useTransition();

  function resetForm() {
    setTipoOrigen("CLIENTE");
    setClienteId("");
    setPagador("DESTINATARIO");
    setMedioPrevisto("");
    setZonaId(null);
    setZonaManual(false);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);

    if (tipoOrigen === "CLIENTE" && !clienteId) {
      toast.error("Seleccioná un cliente");
      return;
    }

    startTransition(async () => {
      const latRaw = form.get("lat") as string;
      const lngRaw = form.get("lng") as string;
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;

      const result = await createEnvio({
        tipoOrigen,
        clienteId: tipoOrigen === "CLIENTE" ? clienteId : undefined,
        destinatario: form.get("destinatario") as string,
        telefono: (form.get("telefono") as string) || undefined,
        email: (form.get("email") as string) || undefined,
        documentoDestinatario:
          (form.get("documentoDestinatario") as string) || undefined,
        direccion: form.get("direccion") as string,
        notasEntrega: (form.get("notasEntrega") as string) || undefined,
        ventanaDesde: (form.get("ventanaDesde") as string) || undefined,
        ventanaHasta: (form.get("ventanaHasta") as string) || undefined,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        zonaId: zonaManual ? zonaId : null,
        ...(tipoOrigen === "PARTICULAR"
          ? {
              precioServicio: form.get("precioServicio") as string,
              pagador,
              medioPagoPrevisto: medioPrevisto || undefined,
              remitenteNombre:
                (form.get("remitenteNombre") as string) || undefined,
              remitenteTelefono:
                (form.get("remitenteTelefono") as string) || undefined,
            }
          : {}),
      });

      if ("error" in result && result.error) {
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

  const canSubmit =
    tipoOrigen === "PARTICULAR" || clientes.length > 0;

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
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={cn(
                  "min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors",
                  tipoOrigen === "CLIENTE"
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border/70 bg-muted/20 text-muted-foreground",
                )}
                onClick={() => setTipoOrigen("CLIENTE")}
              >
                De un cliente
              </button>
              <button
                type="button"
                className={cn(
                  "min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors",
                  tipoOrigen === "PARTICULAR"
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border/70 bg-muted/20 text-muted-foreground",
                )}
                onClick={() => setTipoOrigen("PARTICULAR")}
              >
                Particular
              </button>
            </div>

            {tipoOrigen === "CLIENTE" ? (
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
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <FormFieldLabel htmlFor="destinatario">
                  {tipoOrigen === "PARTICULAR"
                    ? "Nombre del destinatario *"
                    : "Destinatario *"}
                </FormFieldLabel>
                <Input
                  id="destinatario"
                  name="destinatario"
                  required
                  className="h-11"
                  autoComplete="name"
                />
              </div>

              <div className="space-y-2">
                <FormFieldLabel htmlFor="telefono">
                  Teléfono{tipoOrigen === "PARTICULAR" ? " *" : ""}
                </FormFieldLabel>
                <Input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  required={tipoOrigen === "PARTICULAR"}
                  className="h-11"
                  autoComplete="tel"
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
                  placeholder="opcional"
                />
              </div>

              {tipoOrigen === "PARTICULAR" ? (
                <div className="space-y-2 sm:col-span-2">
                  <FormFieldLabel htmlFor="documentoDestinatario">
                    Documento
                  </FormFieldLabel>
                  <Input
                    id="documentoDestinatario"
                    name="documentoDestinatario"
                    inputMode="numeric"
                    className="h-11"
                    placeholder="Opcional"
                  />
                </div>
              ) : null}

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

            {tipoOrigen === "PARTICULAR" ? (
              <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Datos del servicio
                </p>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="precioServicio">
                    Precio cobrado por el servicio *
                  </FormFieldLabel>
                  <Input
                    id="precioServicio"
                    name="precioServicio"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="1"
                    required
                    className="h-11"
                    placeholder="0"
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel>Quién paga *</FormFieldLabel>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className={cn(
                        "min-h-11 rounded-xl border text-sm font-medium",
                        pagador === "DESTINATARIO"
                          ? "border-primary bg-primary/15"
                          : "border-border/70",
                      )}
                      onClick={() => setPagador("DESTINATARIO")}
                    >
                      Destinatario
                    </button>
                    <button
                      type="button"
                      className={cn(
                        "min-h-11 rounded-xl border text-sm font-medium",
                        pagador === "REMITENTE"
                          ? "border-primary bg-primary/15"
                          : "border-border/70",
                      )}
                      onClick={() => setPagador("REMITENTE")}
                    >
                      Remitente
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <FormFieldLabel>Forma prevista de pago</FormFieldLabel>
                  <Select
                    value={medioPrevisto}
                    onValueChange={(v) => setMedioPrevisto(v ?? "")}
                    items={MEDIOS.map((m) => ({
                      value: m.value,
                      label: m.label,
                    }))}
                  >
                    <SelectTrigger className="h-11 w-full">
                      <SelectValue placeholder="Opcional" />
                    </SelectTrigger>
                    <SelectContent>
                      {MEDIOS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  Estado del cobro: PENDIENTE (automático)
                </p>

                {pagador === "REMITENTE" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <FormFieldLabel htmlFor="remitenteNombre">
                        Nombre del remitente *
                      </FormFieldLabel>
                      <Input
                        id="remitenteNombre"
                        name="remitenteNombre"
                        required
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <FormFieldLabel htmlFor="remitenteTelefono">
                        Teléfono del remitente *
                      </FormFieldLabel>
                      <Input
                        id="remitenteTelefono"
                        name="remitenteTelefono"
                        type="tel"
                        required
                        className="h-11"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ventana horaria (hora Argentina)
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

            {tipoOrigen === "CLIENTE" && clientes.length === 0 ? (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Creá un cliente primero en /admin/clientes
              </p>
            ) : null}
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
              disabled={pending || !canSubmit}
              className="min-w-[120px] min-h-11"
            >
              {pending ? "Guardando..." : "Crear envío"}
            </Button>
          </FormDialogActions>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}
