"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { createCliente, updateCliente } from "@/app/admin/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Cliente = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  tarifaPorEnvio: { toString(): string } | null;
};

export function ClienteFormSheet({
  cliente,
  trigger,
}: {
  cliente?: Cliente;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const isEdit = !!cliente;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const tarifaRaw = (form.get("tarifaPorEnvio") as string).trim();
    const tarifaPorEnvio = tarifaRaw ? Number(tarifaRaw) : null;

    const data = {
      nombre: form.get("nombre") as string,
      telefono: (form.get("telefono") as string) || undefined,
      email: (form.get("email") as string) || undefined,
      tarifaPorEnvio:
        tarifaPorEnvio != null && !Number.isNaN(tarifaPorEnvio) ? tarifaPorEnvio : null,
    };

    startTransition(async () => {
      const result = isEdit
        ? await updateCliente(cliente.id, data)
        : await createCliente(data);

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Cliente actualizado" : "Cliente creado");
      setOpen(false);
    });
  }

  const tarifaDefault = cliente?.tarifaPorEnvio
    ? Number(cliente.tarifaPorEnvio.toString())
    : "";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(buttonVariants({ variant: isEdit ? "ghost" : "default", size: isEdit ? "sm" : "default" }))}
      >
        {trigger ?? (isEdit ? "Editar" : "Nuevo cliente")}
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{isEdit ? "Editar cliente" : "Nuevo cliente"}</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre *</Label>
            <Input id="nombre" name="nombre" defaultValue={cliente?.nombre} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefono">Teléfono</Label>
            <Input id="telefono" name="telefono" defaultValue={cliente?.telefono ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" defaultValue={cliente?.email ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tarifaPorEnvio">Tarifa por entrega ($)</Label>
            <Input
              id="tarifaPorEnvio"
              name="tarifaPorEnvio"
              type="number"
              min={0}
              step={0.01}
              placeholder="500 (default)"
              defaultValue={tarifaDefault}
            />
            <p className="text-xs text-muted-foreground">
              Usada en liquidaciones al cliente. Vacío = $500.
            </p>
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
