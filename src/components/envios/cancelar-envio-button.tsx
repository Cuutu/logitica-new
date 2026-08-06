"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cancelarEnvio } from "@/app/admin/envios/detail-actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CancelarEnvioButton({
  envioId,
  estado,
}: {
  envioId: string;
  estado: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (estado === "ENTREGADO" || estado === "REPROGRAMADO" || estado === "CANCELADO")
    return null;

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelarEnvio(envioId);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Envío cancelado — queda reprogramado");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive",
          )}
        >
          Cancelar
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cancelar envío?</DialogTitle>
            <DialogDescription>
              Se marca como reprogramado y se saca de la ruta. Podés volver a
              asignarlo después.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Volver
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={pending}
            >
              {pending ? "..." : "Confirmar cancelación"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminWriteOnly>
  );
}
