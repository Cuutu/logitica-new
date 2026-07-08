"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  cerrarLiquidacionCliente,
  marcarLiquidacionClientePagada,
} from "@/app/admin/liquidaciones/actions";
import type { EstadoLiquidacion } from "@/generated/prisma/client";

export function LiquidacionClienteActions({
  id,
  estado,
}: {
  id: string;
  estado: EstadoLiquidacion;
}) {
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ error?: string; success?: boolean }>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) toast.error(result.error);
      else toast.success("Actualizado");
    });
  }

  return (
    <div className="flex flex-wrap gap-1">
      {estado === "BORRADOR" && (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => run(() => cerrarLiquidacionCliente(id))}
        >
          Cerrar
        </Button>
      )}
      {estado === "CERRADA" && (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => marcarLiquidacionClientePagada(id))}
        >
          Marcar pagada
        </Button>
      )}
      {estado === "PAGADA" && (
        <span className="text-xs text-muted-foreground">Pagada</span>
      )}
    </div>
  );
}
