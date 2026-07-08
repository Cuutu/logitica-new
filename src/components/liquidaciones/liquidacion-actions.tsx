"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import {
  cerrarLiquidacion,
  marcarLiquidacionPagada,
  eliminarLiquidacionBorrador,
} from "@/app/admin/liquidaciones/actions";
import type { EstadoLiquidacion } from "@/generated/prisma/client";

const ESTADO_LABEL: Record<EstadoLiquidacion, string> = {
  BORRADOR: "Borrador",
  CERRADA: "Cerrada",
  PAGADA: "Pagada",
};

export function LiquidacionActions({
  id,
  estado,
}: {
  id: string;
  estado: EstadoLiquidacion;
}) {
  const router = useRouter();
  const { canWrite } = useAdminPanel();
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ error?: string; success?: boolean }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Actualizado");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
        {ESTADO_LABEL[estado]}
      </span>
      {canWrite && estado === "BORRADOR" && (
        <>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => cerrarLiquidacion(id))}
          >
            Cerrar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => eliminarLiquidacionBorrador(id))}
          >
            Eliminar
          </Button>
        </>
      )}
      {canWrite && estado === "CERRADA" && (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => marcarLiquidacionPagada(id))}
        >
          Marcar pagada
        </Button>
      )}
    </div>
  );
}
