"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { updateEnvio } from "@/app/admin/envios/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
};

function toDatetimeLocal(d: Date | null) {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EditarEnvioSheet({ envio }: { envio: Envio }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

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
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Envío actualizado — dirección re-geocodificada si cambió");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
        Editar
      </SheetTrigger>
      <SheetContent className="overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Editar envío</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="destinatario">Destinatario *</Label>
            <Input
              id="destinatario"
              name="destinatario"
              defaultValue={envio.destinatario}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefono">Teléfono</Label>
            <Input
              id="telefono"
              name="telefono"
              defaultValue={envio.telefono ?? ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={envio.email ?? ""}
            />
          </div>
          <AddressAutocomplete
            id={`direccion-${envio.id}`}
            label="Dirección *"
            defaultValue={envio.direccion}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="ventanaDesde">Ventana desde</Label>
              <Input
                id="ventanaDesde"
                name="ventanaDesde"
                type="datetime-local"
                defaultValue={toDatetimeLocal(envio.ventanaDesde)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ventanaHasta">Ventana hasta</Label>
              <Input
                id="ventanaHasta"
                name="ventanaHasta"
                type="datetime-local"
                defaultValue={toDatetimeLocal(envio.ventanaHasta)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notasEntrega">Notas</Label>
            <Textarea
              id="notasEntrega"
              name="notasEntrega"
              defaultValue={envio.notasEntrega ?? ""}
              rows={2}
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Guardando..." : "Guardar cambios"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
    </AdminWriteOnly>
  );
}
