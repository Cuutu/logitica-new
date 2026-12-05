"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeClientePassword } from "@/app/cliente/actions";

export function ClienteCambiarPasswordForm() {
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);

    startTransition(async () => {
      const result = await changeClientePassword({
        currentPassword: form.get("current") as string,
        newPassword: form.get("new") as string,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.sesionRenovada === false) {
        // La sesión de este navegador también se cerró: hay que volver a entrar.
        toast.success("Contraseña actualizada. Entrá de nuevo con la nueva.");
        await signOut({
          callbackUrl: "/login?relogin=1&reason=password_cambiada",
        });
        return;
      }

      toast.success(
        "Contraseña actualizada. Se cerró la sesión en los demás dispositivos.",
      );
      formEl.reset();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="current">Contraseña actual</Label>
        <Input id="current" name="current" type="password" required className="h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new">Nueva contraseña</Label>
        <Input
          id="new"
          name="new"
          type="password"
          required
          minLength={6}
          className="h-11"
        />
      </div>
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? "Guardando..." : "Cambiar contraseña"}
      </Button>
    </form>
  );
}
