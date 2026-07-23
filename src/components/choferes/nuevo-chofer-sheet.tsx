"use client";

import { useState, useTransition } from "react";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import { createChofer } from "@/app/admin/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NuevoChoferSheet() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);

    startTransition(async () => {
      const result = await createChofer({
        nombre: form.get("nombre") as string,
        email: form.get("email") as string,
        password: form.get("password") as string,
        telefono: form.get("telefono") as string,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Chofer creado");
      setOpen(false);
      formEl.reset();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={cn(buttonVariants({ size: "sm" }))}>
        Nuevo chofer
      </DialogTrigger>

      <FormDialogContent
        icon={<Truck />}
        title="Nuevo chofer"
        description="Creá acceso para que vea rutas y marque entregas desde el celular."
      >
        <form onSubmit={handleSubmit}>
          <FormDialogBody>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="nombre">Nombre *</FormFieldLabel>
              <Input
                id="nombre"
                name="nombre"
                required
                className="h-11"
                placeholder="Nombre completo"
                autoComplete="name"
              />
            </div>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="email">Email *</FormFieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                required
                className="h-11"
                autoComplete="email"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FormFieldLabel htmlFor="password">Contraseña *</FormFieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  className="h-11"
                  autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <FormFieldLabel htmlFor="telefono">Teléfono *</FormFieldLabel>
                <Input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  required
                  className="h-11"
                  autoComplete="tel"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Mínimo 6 caracteres. El chofer entra en /chofer con este email.
            </p>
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
              {pending ? "Creando..." : "Crear chofer"}
            </Button>
          </FormDialogActions>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}
