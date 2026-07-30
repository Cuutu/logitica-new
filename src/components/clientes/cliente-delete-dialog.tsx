"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import { deleteCliente } from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  clienteId: string;
  clienteNombre: string;
  enviosCount: number;
  triggerClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export function ClienteDeleteDialog({
  clienteId,
  clienteNombre,
  enviosCount,
  triggerClassName,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: Props) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolledOpen;
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();

  const canDelete = enviosCount === 0;
  const matches = confirm.trim() === clienteNombre;

  function handleOpenChange(next: boolean) {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
    if (!next) setConfirm("");
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteCliente(clienteId, confirm);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Tienda eliminada");
      handleOpenChange(false);
      setConfirm("");
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        {!hideTrigger ? (
          <DialogTrigger
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-destructive hover:bg-destructive/10 hover:text-destructive",
              triggerClassName,
            )}
          >
            <Trash2 className="mr-1 size-3.5" />
            Borrar
          </DialogTrigger>
        ) : null}

        <FormDialogContent
          tone="destructive"
          icon={<Trash2 />}
          title="¿Borrar esta tienda?"
          description="Esta acción no se puede deshacer."
          showCloseButton
        >
          <FormDialogBody className="space-y-4">
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3">
              <p className="font-semibold">{clienteNombre}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Se eliminan tarifas, liquidaciones, invitaciones y usuarios del
                portal vinculados.
              </p>
            </div>

            {!canDelete ? (
              <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="text-sm text-amber-950 dark:text-amber-100">
                  No podés borrar esta tienda porque tiene{" "}
                  <strong>{enviosCount}</strong> envío
                  {enviosCount === 1 ? "" : "s"}.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Para confirmar, escribí el nombre de la tienda:
                </p>
                <p className="rounded-lg border bg-muted/50 px-3 py-2 text-center font-mono text-sm font-semibold">
                  {clienteNombre}
                </p>
                <Input
                  id={`delete-confirm-${clienteId}`}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Escribí el nombre acá"
                  className="h-11"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </div>
            )}
          </FormDialogBody>

          <FormDialogActions className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full sm:w-auto"
              disabled={pending}
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            {canDelete ? (
              <Button
                type="button"
                disabled={pending || !matches}
                className="h-11 w-full min-w-[140px] bg-destructive text-white hover:bg-destructive/90 sm:w-auto"
                onClick={handleDelete}
              >
                {pending ? "Borrando..." : "Borrar tienda"}
              </Button>
            ) : null}
          </FormDialogActions>
        </FormDialogContent>
      </Dialog>
    </AdminWriteOnly>
  );
}
