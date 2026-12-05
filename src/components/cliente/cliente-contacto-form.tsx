"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateClienteContacto } from "@/app/cliente/actions";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp/phone";

export type ContactoPublico = {
  whatsapp: boolean;
  telefono: boolean;
  email: boolean;
};

function OpcionPublica({
  checked,
  onChange,
  label,
  ayuda,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  ayuda?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={checked && !disabled}
        disabled={disabled}
        onCheckedChange={(v) => onChange(Boolean(v))}
        className="mt-0.5"
      />
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-normal">
          {label}
        </Label>
        {ayuda ? (
          <p className="text-xs text-muted-foreground">{ayuda}</p>
        ) : null}
      </div>
    </div>
  );
}

export function ClienteContactoForm({
  email,
  telefono,
  publico,
}: {
  email: string | null;
  telefono: string | null;
  publico: ContactoPublico;
}) {
  const [pending, startTransition] = useTransition();
  const [emailValue, setEmailValue] = useState(email ?? "");
  const [telefonoValue, setTelefonoValue] = useState(telefono ?? "");
  const [mostrar, setMostrar] = useState<ContactoPublico>(publico);

  const sinTelefono = !telefonoValue.trim();
  const esCelular = Boolean(normalizeWhatsAppPhone(telefonoValue));
  const sinEmail = !emailValue.trim();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateClienteContacto({
        email: emailValue,
        telefono: telefonoValue,
        mostrarWhatsapp: mostrar.whatsapp,
        mostrarTelefono: mostrar.telefono,
        mostrarEmail: mostrar.email,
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
      </div>

      <fieldset className="space-y-3 rounded-xl border border-border/70 p-4">
        <legend className="px-1 text-sm font-medium">
          Qué ven tus compradores
        </legend>
        <p className="text-xs text-muted-foreground">
          En el seguimiento del envío y en los mails que reciben. Si no marcás
          nada, solo ven el nombre y el logo de tu tienda.
        </p>
        <OpcionPublica
          checked={mostrar.whatsapp}
          onChange={(v) => setMostrar((m) => ({ ...m, whatsapp: v }))}
          label="Botón para escribirte por WhatsApp"
          ayuda={
            sinTelefono
              ? "Cargá un teléfono para activarlo."
              : esCelular
                ? undefined
                : "El teléfono no parece un celular: el botón no va a aparecer."
          }
          disabled={sinTelefono}
        />
        <OpcionPublica
          checked={mostrar.telefono}
          onChange={(v) => setMostrar((m) => ({ ...m, telefono: v }))}
          label="Botón para llamarte"
          ayuda={sinTelefono ? "Cargá un teléfono para activarlo." : undefined}
          disabled={sinTelefono}
        />
        <OpcionPublica
          checked={mostrar.email}
          onChange={(v) => setMostrar((m) => ({ ...m, email: v }))}
          label="Tu email de contacto"
          ayuda={sinEmail ? "Cargá un email para activarlo." : undefined}
          disabled={sinEmail}
        />
      </fieldset>

      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Guardando..." : "Guardar contacto"}
      </Button>
    </form>
  );
}
