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
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide">
        {ESTADO_LABEL[estado]}
      </span>
      {canWrite && estado === "BORRADOR" && (
        <>
          <Button
            size="xs"
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => cerrarLiquidacion(id))}
          >
            Cerrar
          </Button>
          <Button
            size="xs"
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
          size="xs"
          disabled={pending}
          onClick={() => run(() => marcarLiquidacionPagada(id))}
        >
          Pagada
        </Button>
      )}
    </div>
  );
}
