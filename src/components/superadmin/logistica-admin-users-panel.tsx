"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  resetLogisticaAdminPassword,
  toggleLogisticaAdminActivo,
} from "@/app/superadmin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AdminUser = {
  id: string;
  email: string;
  nombre: string;
  rol: string;
  activo: boolean;
};

export function LogisticaAdminUsersPanel({
  logisticaId,
  users,
}: {
  logisticaId: string;
  users: AdminUser[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [generated, setGenerated] = useState<{
    email: string;
    password: string;
  } | null>(null);

  function resetPassword(userId: string, newPassword?: string) {
    setGenerated(null);
    startTransition(async () => {
      const result = await resetLogisticaAdminPassword({
        logisticaId,
        userId,
        newPassword,
      });
      if ("error" in result && result.error) {
        alert(result.error);
        return;
      }
      if (result.success && result.password && result.email) {
        setGenerated({ email: result.email, password: result.password });
      }
      router.refresh();
    });
  }

  function toggleActivo(userId: string, activo: boolean) {
    startTransition(async () => {
      const result = await toggleLogisticaAdminActivo({
        logisticaId,
        userId,
        activo,
      });
      if ("error" in result && result.error) alert(result.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin usuarios admin.</p>
      ) : (
        users.map((u) => (
          <div key={u.id} className="space-y-3 rounded border p-3 text-sm">
            <div>
              <p className="font-medium">{u.nombre}</p>
              <p className="text-muted-foreground">
                {u.email} · {u.rol}
                {!u.activo && " · inactivo"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => resetPassword(u.id)}
              >
                Generar password temporal
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => toggleActivo(u.id, !u.activo)}
              >
                {u.activo ? "Desactivar usuario" : "Activar usuario"}
              </Button>
            </div>
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                resetPassword(u.id, String(fd.get("password") ?? ""));
              }}
            >
              <div className="space-y-1">
                <Label htmlFor={`pwd-${u.id}`} className="text-xs">
                  Password manual
                </Label>
                <Input
                  id={`pwd-${u.id}`}
                  name="password"
                  type="password"
                  minLength={6}
                  className="h-8 w-44"
                  required
                />
              </div>
              <Button type="submit" size="sm" disabled={pending}>
                Guardar
              </Button>
            </form>
          </div>
        ))
      )}
      {generated && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p className="font-medium">Password temporal generada</p>
          <p className="mt-1 font-mono">
            {generated.email} / {generated.password}
          </p>
          <p className="mt-1 text-muted-foreground">
            Copiala ahora. No se vuelve a mostrar.
          </p>
        </div>
      )}
    </div>
  );
}
