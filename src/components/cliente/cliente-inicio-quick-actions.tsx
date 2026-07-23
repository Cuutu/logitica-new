"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClienteNuevoEnvioMethodDialog } from "@/components/cliente/cliente-nuevo-envio-method-dialog";

export function ClienteInicioQuickActions() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ClienteNuevoEnvioMethodDialog open={open} onOpenChange={setOpen} />
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 w-full touch-manipulation rounded-full px-4 text-sm sm:h-9 sm:w-auto"
      >
        <Plus className="size-4" />
        Nuevo envío
      </Button>
    </>
  );
}
