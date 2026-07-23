"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AddressAutocomplete } from "@/components/envios/address-autocomplete";
import { VentanaTextField } from "@/components/envios/ventana-text-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createEnvioCliente } from "@/app/cliente/actions";

export function ClienteNuevoEnvioForm({ onSuccess }: { onSuccess?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const latRaw = form.get("lat") as string;
      const lngRaw = form.get("lng") as string;
      const lat = latRaw ? Number(latRaw) : null;
      const lng = lngRaw ? Number(lngRaw) : null;

      const result = await createEnvioCliente({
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

      toast.success("Envío creado — queda pendiente de asignación");
      if (onSuccess) {
        onSuccess();
        router.refresh();
        return;
      }
      router.push(result.envioId ? `/cliente/envios/${result.envioId}` : "/cliente/envios");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="destinatario">Destinatario *</Label>
          <Input id="destinatario" name="destinatario" required className="h-11" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telefono">Teléfono</Label>
          <Input id="telefono" name="telefono" type="tel" className="h-11" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" className="h-11" placeholder="avisos de entrega" />
        </div>
        <AddressAutocomplete id="cliente-direccion" required />
        <div className="grid gap-3 sm:grid-cols-2">
          <VentanaTextField
            id="ventanaDesde"
            name="ventanaDesde"
            label="Ventana desde"
            placeholder="hoy 9:00"
          />
          <VentanaTextField
            id="ventanaHasta"
            name="ventanaHasta"
            label="Ventana hasta"
            placeholder="hoy 19:00"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="notasEntrega">Notas para el chofer</Label>
          <Textarea id="notasEntrega" name="notasEntrega" rows={2} className="resize-none" />
        </div>
      </div>

      <Button type="submit" disabled={pending} className="min-h-12 w-full text-base">
        {pending ? "Guardando..." : "Crear envío"}
      </Button>
    </form>
  );
}
