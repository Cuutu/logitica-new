"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Building2, Check, Copy } from "lucide-react";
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
  createClienteYLinkInvitacion,
  updateCliente,
} from "@/app/admin/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Cliente = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
};

export function ClienteFormSheet({
  cliente,
  trigger,
  triggerClassName,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  cliente?: Cliente;
  trigger?: React.ReactNode;
  triggerClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolledOpen;
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const isEdit = !!cliente;

  function resetDialog() {
    setInviteUrl(null);
    setCopied(false);
  }

  function setOpen(next: boolean) {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
    if (!next) resetDialog();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    const data = {
      nombre: form.get("nombre") as string,
      telefono: (form.get("telefono") as string) || undefined,
      email: (form.get("email") as string) || undefined,
    };

    startTransition(async () => {
      if (isEdit) {
        const result = await updateCliente(cliente.id, data);
        if ("error" in result && result.error) {
          toast.error(result.error);
          return;
        }
        toast.success("Cliente actualizado");
        setOpen(false);
        router.refresh();
        return;
      }

      const result = await createClienteYLinkInvitacion({
        nombre: data.nombre,
        telefono: data.telefono,
      });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      if (!("url" in result) || !result.url) return;
      setInviteUrl(result.url);
      toast.success("Cliente creado — copiá el link y envialo por WhatsApp");
      router.refresh();
    });
  }

  async function copyLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Link copiado");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(
            buttonVariants({
              variant: isEdit ? "ghost" : "default",
              size: isEdit ? "sm" : "default",
            }),
            triggerClassName,
          )}
        >
          {trigger ?? (isEdit ? "Editar" : "Nuevo cliente")}
        </DialogTrigger>
      ) : null}

      <FormDialogContent
        icon={<Building2 />}
        title={isEdit ? "Editar cliente" : "Nuevo cliente"}
        description={
          isEdit
            ? "Actualizá datos de contacto."
            : inviteUrl
              ? "Compartí el link con la tienda para que cree su acceso."
              : "Invitá con link. La tienda elige contraseña."
        }
      >
        <form onSubmit={handleSubmit}>
          <FormDialogBody>
            {inviteUrl ? (
              <div className="space-y-2">
                <FormFieldLabel>Link de invitación</FormFieldLabel>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={inviteUrl}
                    className="h-11 font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11 shrink-0"
                    onClick={copyLink}
                  >
                    {copied ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Un solo uso · vence en 7 días · la tienda solo elige contraseña
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="nombre">Nombre *</FormFieldLabel>
                  <Input
                    id="nombre"
                    name="nombre"
                    defaultValue={cliente?.nombre}
                    required
                    className="h-11"
                    placeholder="Ej. Tienda Norte"
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="telefono">Teléfono</FormFieldLabel>
                  <Input
                    id="telefono"
                    name="telefono"
                    type="tel"
                    defaultValue={cliente?.telefono ?? ""}
                    className="h-11"
                  />
                </div>
                {isEdit ? (
                  <div className="space-y-2">
                    <FormFieldLabel htmlFor="email">Email</FormFieldLabel>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      defaultValue={cliente?.email ?? ""}
                      className="h-11"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Con el link la tienda solo elige contraseña. Ingresa con el
                    nombre de la tienda.
                  </p>
                )}
              </>
            )}
          </FormDialogBody>

          <FormDialogActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {inviteUrl ? "Cerrar" : "Cancelar"}
            </Button>
            {!inviteUrl ? (
              <Button type="submit" disabled={pending} className="min-w-[140px]">
                {pending
                  ? "Guardando..."
                  : isEdit
                    ? "Guardar cambios"
                    : "Crear y generar link"}
              </Button>
            ) : null}
          </FormDialogActions>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}
