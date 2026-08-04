"use client";

import { useEffect, useState, useTransition } from "react";
import { Bike, ArrowLeftRight } from "lucide-react";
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
import {
  activateOwnChoferProfileAction,
  getDriverModeBootstrapAction,
  linkExistingChoferProfileAction,
  switchToChoferModeAction,
} from "@/app/admin/driver-mode-actions";
import { cn } from "@/lib/utils";

type Linkable = {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  activo: boolean;
};

type Bootstrap = {
  hasProfile: boolean;
  profileActive: boolean;
  telefono: string;
  nombre: string;
  email: string;
  linkable: Linkable[];
};

export function CambiarModoChoferButton({
  className,
  variant = "sidebar",
}: {
  className?: string;
  variant?: "sidebar" | "header";
}) {
  const [open, setOpen] = useState(false);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [linkId, setLinkId] = useState<string>("");
  const [confirmLink, setConfirmLink] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    startTransition(async () => {
      const data = await getDriverModeBootstrapAction();
      if ("error" in data) {
        toast.error(data.error);
        setOpen(false);
        return;
      }
      setBoot(data);
      setLinkId("");
      setConfirmLink(false);
    });
  }, [open]);

  function trySwitch() {
    startTransition(async () => {
      const result = await switchToChoferModeAction();
      if (!result) return;
      if ("needsActivation" in result && result.needsActivation) {
        setOpen(true);
        return;
      }
      if ("error" in result && result.error) {
        toast.error(result.error);
      }
    });
  }

  function handleActivate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await activateOwnChoferProfileAction({
          nombre: form.get("nombre") as string,
          telefono: (form.get("telefono") as string) || "",
        });
      } catch {
        // redirect() throws; ignore
      }
    });
  }

  function handleLink() {
    if (!linkId) {
      toast.error("Elegí un perfil");
      return;
    }
    if (!confirmLink) {
      toast.error("Confirmá la vinculación");
      return;
    }
    startTransition(async () => {
      try {
        await linkExistingChoferProfileAction({
          choferId: linkId,
          confirmed: true,
        });
      } catch {
        // redirect
      }
    });
  }

  const btnClass =
    variant === "sidebar"
      ? cn(
          "w-full justify-start gap-3 rounded-xl border-sidebar-border/70 bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          className,
        )
      : cn("h-9 rounded-full px-3 text-sm font-medium", className);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(btnClass, "min-h-11")}
        disabled={pending}
        onClick={trySwitch}
      >
        <Bike className="size-4 shrink-0" />
        Cambiar a modo chofer
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className="hidden" />
        <FormDialogContent
          icon={<Bike />}
          title="Activá tu perfil de chofer"
          description="Completá tus datos para poder recibir rutas y salir a repartir con esta misma cuenta."
        >
          {!boot ? (
            <FormDialogBody>
              <p className="text-sm text-muted-foreground">Cargando…</p>
            </FormDialogBody>
          ) : boot.hasProfile && !boot.profileActive ? (
            <>
              <FormDialogBody>
                <p className="text-sm text-destructive">
                  Tu perfil de chofer está desactivado.
                </p>
              </FormDialogBody>
              <FormDialogActions>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cerrar
                </Button>
              </FormDialogActions>
            </>
          ) : (
            <form onSubmit={handleActivate}>
              <FormDialogBody>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="modo-chofer-nombre">
                    Nombre *
                  </FormFieldLabel>
                  <Input
                    id="modo-chofer-nombre"
                    name="nombre"
                    required
                    className="h-11"
                    defaultValue={boot.nombre}
                    autoComplete="name"
                    placeholder="Nombre completo"
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="modo-chofer-tel">
                    Teléfono
                  </FormFieldLabel>
                  <Input
                    id="modo-chofer-tel"
                    name="telefono"
                    type="tel"
                    className="h-11"
                    defaultValue={boot.telefono}
                    autoComplete="tel"
                    placeholder="Opcional"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Usás la misma cuenta ({boot.email}). No se crea otra
                  contraseña ni se cambia tu rol.
                </p>

                {boot.linkable.length > 0 ? (
                  <div className="space-y-2 rounded-lg border border-border/70 bg-muted/30 p-3">
                    <p className="text-sm font-medium text-foreground">
                      ¿Ya tenés un perfil de chofer?
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Podés vincular uno existente de esta logística. No se
                      vincula solo por email — elegí y confirmá.
                    </p>
                    <select
                      className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={linkId}
                      onChange={(e) => setLinkId(e.target.value)}
                    >
                      <option value="">Crear perfil nuevo (arriba)</option>
                      {boot.linkable.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre} · {c.email}
                          {!c.activo ? " (inactivo)" : ""}
                        </option>
                      ))}
                    </select>
                    {linkId ? (
                      <label className="flex min-h-11 items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1 size-4"
                          checked={confirmLink}
                          onChange={(e) => setConfirmLink(e.target.checked)}
                        />
                        <span>
                          Confirmo vincular ese perfil a mi cuenta. El acceso
                          chofer anterior se desactiva.
                        </span>
                      </label>
                    ) : null}
                  </div>
                ) : null}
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
                {linkId ? (
                  <Button
                    type="button"
                    disabled={pending || !confirmLink}
                    className="min-w-[140px] min-h-11"
                    onClick={handleLink}
                  >
                    {pending ? "Vinculando…" : "Vincular y entrar"}
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={pending}
                    className="min-w-[140px] min-h-11"
                  >
                    {pending ? "Guardando…" : "Activar y entrar"}
                  </Button>
                )}
              </FormDialogActions>
            </form>
          )}
        </FormDialogContent>
      </Dialog>
    </>
  );
}
