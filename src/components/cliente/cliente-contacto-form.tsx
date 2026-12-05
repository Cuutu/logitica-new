"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateClienteContacto } from "@/app/cliente/actions";

export function ClienteContactoForm({
  email,
  telefono,
}: {
  email: string | null;
  telefono: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [emailValue, setEmailValue] = useState(email ?? "");
  const [telefonoValue, setTelefonoValue] = useState(telefono ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateClienteContacto({
        email: emailValue,
        telefono: telefonoValue,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Contacto guardado");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="contacto-email">Email de notificaciones</Label>
        <Input
          id="contacto-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="ej. tienda@empresa.com"
          value={emailValue}
          onChange={(e) => setEmailValue(e.target.value)}
          className="h-11"
        />
        <p className="text-xs text-muted-foreground">
          Acá llegan avisos de envíos (creado, en camino, entregado,
          incidencia). Vacío = sin mail de empresa.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="contacto-tel">Teléfono de la empresa</Label>
        <Input
          id="contacto-tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="ej. 11 5555-5555"
          value={telefonoValue}
          onChange={(e) => setTelefonoValue(e.target.value)}
          className="h-11"
        />
        <p className="text-xs text-muted-foreground">
          Si es un celular, tus compradores pueden escribirte por WhatsApp
          desde el seguimiento.
        </p>
      </div>
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Guardando..." : "Guardar contacto"}
      </Button>
    </form>
  );
}
