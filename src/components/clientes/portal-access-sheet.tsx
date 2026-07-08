"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { KeyRound, Mail, Trash2, UserPlus, UserX, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  createUsuarioPortal,
  deleteUsuarioPortal,
  inviteUsuarioPortal,
  resetUsuarioPortalPassword,
  toggleUsuarioPortalActivo,
} from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PortalUser = {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
};

type Props = {
  clienteId: string;
  clienteNombre: string;
  portalUsers: PortalUser[];
};

export function PortalAccessSheet({
  clienteId,
  clienteNombre,
  portalUsers,
}: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"invite" | "manual">("invite");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await inviteUsuarioPortal({
        clienteId,
        email: form.get("email") as string,
        nombre: (form.get("nombre") as string) || clienteNombre,
        sendEmail: true,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      if (!("success" in result) || !result.success) return;

      if (result.emailSent) {
        toast.success("Invitación enviada por email");
      } else if (result.password) {
        toast.success("Usuario creado — copiá la contraseña", {
          description: result.password,
          duration: 15000,
        });
        if (result.emailError) {
          toast.message("Email no enviado", { description: result.emailError });
        }
      } else {
        toast.success("Usuario portal creado");
      }

      setOpen(false);
      router.refresh();
    });
  }

  function handleManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createUsuarioPortal({
        clienteId,
        email: form.get("email") as string,
        password: form.get("password") as string,
        nombre: (form.get("nombre") as string) || clienteNombre,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Usuario portal creado");
      setOpen(false);
      router.refresh();
    });
  }

  function runAction(
    label: string,
    fn: () => Promise<{ error?: string; password?: string; emailSent?: boolean; emailError?: string }>,
  ) {
    startTransition(async () => {
      const result = await fn();
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      if (result.password) {
        toast.success(`${label} — nueva contraseña`, {
          description: result.password,
          duration: 15000,
        });
        if (result.emailError) {
          toast.message("Email no enviado", { description: result.emailError });
        }
      } else {
        toast.success(label);
      }
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <div className="space-y-2 min-w-[200px]">
        {portalUsers.length > 0 ? (
          <ul className="space-y-2">
            {portalUsers.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/30 px-2 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{u.nombre}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                </div>
                <Badge variant={u.activo ? "default" : "secondary"} className="text-[10px]">
                  {u.activo ? "Activo" : "Off"}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  title="Reset contraseña"
                  onClick={() =>
                    runAction("Contraseña restablecida", () =>
                      resetUsuarioPortalPassword({
                        userId: u.id,
                        clienteId,
                        sendEmail: true,
                      }),
                    )
                  }
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  title={u.activo ? "Desactivar" : "Activar"}
                  onClick={() =>
                    runAction(u.activo ? "Usuario desactivado" : "Usuario activado", () =>
                      toggleUsuarioPortalActivo({
                        userId: u.id,
                        clienteId,
                        activo: !u.activo,
                      }),
                    )
                  }
                >
                  <UserX className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  title="Eliminar"
                  onClick={() => {
                    if (!confirm(`¿Eliminar acceso de ${u.email}?`)) return;
                    runAction("Usuario eliminado", () =>
                      deleteUsuarioPortal({ userId: u.id, clienteId }),
                    );
                  }}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-muted-foreground">Sin usuarios</span>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
          >
            {portalUsers.length > 0 ? (
              <>
                <UserPlus className="mr-1 size-3.5" />
                Agregar usuario
              </>
            ) : (
              <>
                <KeyRound className="mr-1 size-3.5" />
                Portal
              </>
            )}
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Portal — {clienteNombre}</DialogTitle>
              <DialogDescription>
                Usuarios comparten envíos en /cliente
              </DialogDescription>
            </DialogHeader>

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={mode === "invite" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setMode("invite")}
              >
                <Mail className="mr-1 size-3.5" />
                Invitar email
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === "manual" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setMode("manual")}
              >
                Manual
              </Button>
            </div>

            {mode === "invite" ? (
              <form onSubmit={handleInvite} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="invite-nombre">Nombre</Label>
                  <Input
                    id="invite-nombre"
                    name="nombre"
                    placeholder={clienteNombre}
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-email">Email *</Label>
                  <Input
                    id="invite-email"
                    name="email"
                    type="email"
                    required
                    className="h-10"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Se genera contraseña temporal y se envía por email (si BREVO_API_KEY está
                  configurado).
                </p>
                <DialogFooter>
                  <Button type="submit" disabled={pending}>
                    {pending ? "Enviando..." : "Enviar invitación"}
                  </Button>
                </DialogFooter>
              </form>
            ) : (
              <form onSubmit={handleManual} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="portal-nombre">Nombre</Label>
                  <Input
                    id="portal-nombre"
                    name="nombre"
                    placeholder={clienteNombre}
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="portal-email">Email *</Label>
                  <Input
                    id="portal-email"
                    name="email"
                    type="email"
                    required
                    className="h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="portal-password">Contraseña *</Label>
                  <Input
                    id="portal-password"
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    className="h-10"
                  />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={pending}>
                    {pending ? "Creando..." : "Crear acceso"}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminWriteOnly>
  );
}
