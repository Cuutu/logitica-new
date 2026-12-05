"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Check,
  Copy,
  KeyRound,
  Link2,
  Trash2,
  UserPlus,
  UserX,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
  FormFieldLabel,
} from "@/components/admin/form-dialog";
import {
  createUsuarioPortal,
  deleteUsuarioPortal,
  generarLinkCambioPasswordPortal,
  generarLinkInvitacionPortal,
  resetUsuarioPortalPassword,
  toggleUsuarioPortalActivo,
} from "@/app/admin/actions";
import {
  AdminWriteOnly,
  useAdminPanel,
} from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { portalLoginLabel } from "@/lib/portal-login-utils";
import {
  LinkCambioPasswordGenerado,
  mensajeLinkCambioPassword,
  type LinkCambioPassword,
} from "@/components/acceso/link-cambio-password";
import { cn } from "@/lib/utils";

type PortalUser = {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
  portalPendiente?: boolean;
};

export function portalUsuariosResumenLabel(portalUsers: PortalUser[]) {
  if (portalUsers.length === 0) return "Sin usuarios";
  const activos = portalUsers.filter((u) => u.activo).length;
  if (activos === 0) {
    return `${portalUsers.length} usuario${portalUsers.length === 1 ? "" : "s"}`;
  }
  return `${activos} usuario${activos === 1 ? "" : "s"} activo${activos === 1 ? "" : "s"}`;
}

type Props = {
  clienteId: string;
  clienteNombre: string;
  /** Teléfono de la tienda, para mandar links por WhatsApp. */
  clienteTelefono?: string | null;
  portalUsers: PortalUser[];
  /** inline = panel embebido (móvil). summary = resumen clickeable + dialog (desktop). */
  presentation?: "inline" | "summary";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  summaryClassName?: string;
};

export function PortalAccessSheet({
  clienteId,
  clienteNombre,
  clienteTelefono,
  portalUsers,
  presentation = "inline",
  open: openProp,
  onOpenChange,
  hideTrigger = false,
  summaryClassName,
}: Props) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const manageOpen = isControlled ? openProp : uncontrolledOpen;
  const [addOpen, setAddOpen] = useState(false);
  const [mode, setMode] = useState<"link" | "manual">("link");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const [passwordLink, setPasswordLink] = useState<
    (LinkCambioPassword & { userId: string }) | null
  >(null);
  const router = useRouter();
  const { canWrite } = useAdminPanel();

  function setManageOpen(next: boolean) {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  function handleGenerateLink() {
    startTransition(async () => {
      const result = await generarLinkInvitacionPortal(clienteId);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      setInviteUrl(result.url);
      setCopied(false);
      toast.success("Link generado — copialo y envialo por WhatsApp");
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
      setAddOpen(false);
      router.refresh();
    });
  }

  function generarLinkPassword(userId: string) {
    if (
      passwordLink?.userId === userId &&
      !confirm("¿Generar otro link? El anterior deja de funcionar.")
    ) {
      return;
    }
    startTransition(async () => {
      const result = await generarLinkCambioPasswordPortal({
        userId,
        clienteId,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setPasswordLink({
        userId,
        url: result.url,
        expiresAt: result.expiresAt,
      });
      toast.success("Link generado — mandáselo por WhatsApp");
    });
  }

  function runAction(
    label: string,
    fn: () => Promise<{ error?: string; password?: string }>,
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
      } else {
        toast.success(label);
      }
      router.refresh();
    });
  }

  const panel = (
    <div className="min-w-0 space-y-2">
      {portalUsers.length > 0 ? (
        <ul className="space-y-2">
          {portalUsers.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/30 px-2 py-1.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{u.nombre}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  Usuario: {portalLoginLabel(u)}
                </p>
              </div>
              <Badge
                variant={
                  u.portalPendiente
                    ? "secondary"
                    : u.activo
                      ? "default"
                      : "secondary"
                }
                className="text-[10px]"
              >
                {u.portalPendiente
                  ? "Pendiente"
                  : u.activo
                    ? "Activo"
                    : "Off"}
              </Badge>
              {!u.portalPendiente && canWrite ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || !u.activo}
                    title="Link para que elija una contraseña nueva"
                    aria-label={`Link para cambiar la contraseña de ${u.nombre}`}
                    onClick={() => generarLinkPassword(u.id)}
                  >
                    <KeyRound className="size-3.5" />
                  </Button>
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
                          sendEmail: false,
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
                      runAction(
                        u.activo ? "Usuario desactivado" : "Usuario activado",
                        () =>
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
                </>
              ) : null}
              {passwordLink?.userId === u.id ? (
                <div className="basis-full pt-1">
                  <LinkCambioPasswordGenerado
                    link={passwordLink}
                    telefono={clienteTelefono}
                    mensaje={mensajeLinkCambioPassword({
                      nombre: u.nombre,
                      url: passwordLink.url,
                      usuario: portalLoginLabel(u),
                    })}
                    destinatario="a la tienda"
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-xs text-muted-foreground">Sin usuarios</span>
      )}

      {canWrite ? (
        <Dialog
          open={addOpen}
          onOpenChange={(v) => {
            setAddOpen(v);
            if (!v) {
              setInviteUrl(null);
              setCopied(false);
            }
          }}
        >
          <DialogTrigger
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "w-full",
            )}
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
          <FormDialogContent
            icon={<KeyRound />}
            title={`Portal — ${clienteNombre}`}
            description="Compartí un link por WhatsApp o creá el usuario a mano."
            className="sm:max-w-md"
          >
            <div>
              <FormDialogBody>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={mode === "link" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => setMode("link")}
                  >
                    <Link2 className="mr-1 size-3.5" />
                    Link WhatsApp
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

                {mode === "link" ? (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Link de un solo uso (7 días). La tienda solo elige
                      contraseña e ingresa con el nombre de la tienda.
                    </p>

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
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <form id={`portal-manual-${clienteId}`} onSubmit={handleManual}>
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <FormFieldLabel htmlFor={`portal-nombre-${clienteId}`}>
                          Nombre
                        </FormFieldLabel>
                        <Input
                          id={`portal-nombre-${clienteId}`}
                          name="nombre"
                          placeholder={clienteNombre}
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <FormFieldLabel htmlFor={`portal-email-${clienteId}`}>
                          Email *
                        </FormFieldLabel>
                        <Input
                          id={`portal-email-${clienteId}`}
                          name="email"
                          type="email"
                          required
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <FormFieldLabel htmlFor={`portal-password-${clienteId}`}>
                          Contraseña *
                        </FormFieldLabel>
                        <Input
                          id={`portal-password-${clienteId}`}
                          name="password"
                          type="password"
                          required
                          minLength={6}
                          className="h-11"
                        />
                      </div>
                    </div>
                  </form>
                )}
              </FormDialogBody>

              <FormDialogActions>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddOpen(false)}
                  disabled={pending}
                >
                  Cerrar
                </Button>
                {mode === "link" ? (
                  <Button
                    type="button"
                    disabled={pending}
                    className="min-w-[140px]"
                    onClick={handleGenerateLink}
                  >
                    {pending
                      ? "Generando..."
                      : inviteUrl
                        ? "Nuevo link"
                        : "Generar link"}
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    form={`portal-manual-${clienteId}`}
                    disabled={pending}
                    className="min-w-[140px]"
                  >
                    {pending ? "Creando..." : "Crear acceso"}
                  </Button>
                )}
              </FormDialogActions>
            </div>
          </FormDialogContent>
        </Dialog>
      ) : null}
    </div>
  );

  if (presentation === "inline") {
    return <AdminWriteOnly>{panel}</AdminWriteOnly>;
  }

  // summary (desktop): clickable label opens manage dialog
  const resumen = portalUsuariosResumenLabel(portalUsers);

  return (
    <>
      {!hideTrigger ? (
        <button
          type="button"
          className={cn(
            "text-left text-sm text-muted-foreground transition-colors",
            "hover:text-foreground hover:underline underline-offset-2",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm",
            summaryClassName,
          )}
          onClick={() => setManageOpen(true)}
        >
          {resumen}
        </button>
      ) : null}

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <FormDialogContent
          icon={<KeyRound />}
          title={`Portal — ${clienteNombre}`}
          description="Usuarios con acceso a la tienda."
          showCloseButton
          className="sm:max-w-md"
        >
          <FormDialogBody className="pt-1">{panel}</FormDialogBody>
        </FormDialogContent>
      </Dialog>
    </>
  );
}
