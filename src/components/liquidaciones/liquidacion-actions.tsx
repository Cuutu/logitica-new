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
  hideEstadoBadge = false,
  payLabel,
  saldoDireccion,
}: {
  id: string;
  estado: EstadoLiquidacion;
  hideEstadoBadge?: boolean;
  payLabel?: string;
  saldoDireccion?: "PAGAR_CHOFER" | "DEVOLVER_LOGISTICA" | "COMPENSADA";
}) {
  const router = useRouter();
  const { canWrite } = useAdminPanel();
  const [pending, startTransition] = useTransition();

  const resolvedPayLabel =
    payLabel ??
    (saldoDireccion === "DEVOLVER_LOGISTICA"
      ? "Registrar devolución"
      : saldoDireccion === "COMPENSADA"
        ? "Marcar compensada"
        : "Liquidar");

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
      {!hideEstadoBadge ? (
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide">
          {ESTADO_LABEL[estado]}
        </span>
      ) : null}
      {canWrite && estado === "BORRADOR" && (
        <>
          <Button
            size="sm"
            variant="secondary"
            className="h-11"
            disabled={pending}
            onClick={() => run(() => cerrarLiquidacion(id))}
          >
            Cerrar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-11"
            disabled={pending}
            onClick={() => run(() => eliminarLiquidacionBorrador(id))}
          >
            Eliminar
          </Button>
        </>
      )}
      {canWrite && estado === "CERRADA" && (
        <>
          <Button
            size="sm"
            className="h-11 px-3.5 font-semibold"
            disabled={pending}
            onClick={() => run(() => marcarLiquidacionPagada(id))}
          >
            {resolvedPayLabel}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-11"
            disabled={pending}
            onClick={() => run(() => eliminarLiquidacionBorrador(id))}
          >
            Anular
          </Button>
        </>
      )}
    </div>
  );
}
