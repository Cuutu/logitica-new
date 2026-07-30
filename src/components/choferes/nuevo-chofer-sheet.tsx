"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, Link2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import {
  createChofer,
  createChoferYLinkInvitacion,
} from "@/app/admin/actions";
import { cn } from "@/lib/utils";

export function NuevoChoferSheet({
  trigger,
  triggerClassName,
}: {
  trigger?: React.ReactNode;
  triggerClassName?: string;
} = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"link" | "manual">("link");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function resetDialog() {
    setMode("link");
    setInviteUrl(null);
    setCopied(false);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);

    startTransition(async () => {
      if (mode === "link") {
        const result = await createChoferYLinkInvitacion({
          nombre: form.get("nombre") as string,
          telefono: form.get("telefono") as string,
        });
        if ("error" in result && result.error) {
          toast.error(result.error);
          return;
        }
        if (!("url" in result) || !result.url) return;
        setInviteUrl(result.url);
        toast.success("Invitación creada — copiá el link y envialo por WhatsApp");
        router.refresh();
        return;
      }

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
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetDialog();
      }}
    >
      <DialogTrigger
        className={cn(buttonVariants({ size: "sm" }), triggerClassName)}
      >
        {trigger ?? "Nuevo chofer"}
      </DialogTrigger>

      <FormDialogContent
        icon={<Truck />}
        title="Nuevo chofer"
        description={
          inviteUrl
            ? "Compartí el link con el chofer para que cree su acceso."
            : "Invitá con link o cargá el chofer vos en la logística."
        }
      >
        <form onSubmit={handleSubmit}>
          <FormDialogBody>
            {!inviteUrl ? (
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "link" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setMode("link")}
                >
                  <Link2 className="mr-1 size-3.5" />
                  Invitar con link
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "manual" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setMode("manual")}
                >
                  <Truck className="mr-1 size-3.5" />
                  Crear por logística
                </Button>
              </div>
            ) : null}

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
                  Un solo uso · vence en 7 días · el chofer elige email y
                  contraseña
                </p>
              </div>
            ) : (
              <>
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
                {mode === "manual" ? (
                  <>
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
                    <div className="space-y-2">
                      <FormFieldLabel htmlFor="password">
                        Contraseña *
                      </FormFieldLabel>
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
                    <p className="text-xs text-muted-foreground">
                      Mínimo 6 caracteres. El chofer entra en /chofer con este
                      email.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Con el link el chofer elige email y contraseña para entrar
                    a /chofer.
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
                  : mode === "link"
                    ? "Crear y generar link"
                    : "Crear chofer"}
              </Button>
            ) : null}
          </FormDialogActions>
        </form>
      </FormDialogContent>
    </Dialog>
  );
}
