"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeleteLogisticaDialog } from "@/components/superadmin/delete-logistica-dialog";

export function LogisticaDangerZone({
  logisticaId,
  logisticaNombre,
}: {
  logisticaId: string;
  logisticaNombre: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="sa-surface border-destructive/30 p-4 md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-destructive">
            Zona de peligro
          </h2>
          <p className="mt-1 text-sm text-white/50">
            Eliminar permanentemente esta logística y sus datos operativos. No
            se puede deshacer. Liquidaciones EMITIDAS/PAGADAS bloquean el
            borrado.
          </p>
        </div>
        <Button
          type="button"
          variant="destructive"
          className="sa-touch w-full shrink-0 sm:w-auto"
          onClick={() => setOpen(true)}
        >
          <Trash2 className="size-4" />
          Eliminar logística
        </Button>
      </div>
      <DeleteLogisticaDialog
        open={open}
        onOpenChange={setOpen}
        logisticaId={logisticaId}
        logisticaNombre={logisticaNombre}
        redirectOnSuccess="/superadmin/logisticas"
      />
    </section>
  );
}
