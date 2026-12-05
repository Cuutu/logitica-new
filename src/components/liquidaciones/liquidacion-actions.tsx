"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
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

type Confirmacion = "anular" | "eliminar";

const CONFIRMACION: Record<
  Confirmacion,
  {
    titulo: string;
    descripcion: string;
    consecuencias: string[];
    boton: string;
    ok: string;
  }
> = {
  anular: {
    titulo: "¿Anular esta liquidación?",
    descripcion: "La liquidación cerrada queda sin efecto.",
    consecuencias: [
      "Las rutas incluidas se liberan y vuelven a quedar pendientes de liquidar.",
      "Los cobros retenidos que se descontaban se liberan.",
      "No se puede deshacer: si hace falta, generá una liquidación nueva.",
    ],
    boton: "Anular liquidación",
    ok: "Liquidación anulada",
  },
  eliminar: {
    titulo: "¿Eliminar este borrador?",
    descripcion: "Se borra la liquidación en borrador.",
    consecuencias: [
      "Las rutas y cobros que incluía quedan libres para liquidarlos de nuevo.",
      "No se puede deshacer.",
    ],
    boton: "Eliminar borrador",
    ok: "Borrador eliminado",
  },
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
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null);

  const resolvedPayLabel =
    payLabel ??
    (saldoDireccion === "DEVOLVER_LOGISTICA"
      ? "Registrar devolución"
      : saldoDireccion === "COMPENSADA"
        ? "Marcar compensada"
        : "Liquidar");

  function run(
    fn: () => Promise<{ error?: string; success?: boolean }>,
    okMsg = "Actualizado",
    onOk?: () => void,
  ) {
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(okMsg);
      onOk?.();
      router.refresh();
    });
  }

  const conf = confirmar ? CONFIRMACION[confirmar] : null;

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
            onClick={() => setConfirmar("eliminar")}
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
            onClick={() => setConfirmar("anular")}
          >
            Anular
          </Button>
        </>
      )}

      <Dialog
        open={confirmar != null}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmar(null);
        }}
      >
        {conf ? (
          <FormDialogContent
            tone="destructive"
            icon={confirmar === "anular" ? <Ban /> : <Trash2 />}
            title={conf.titulo}
            description={conf.descripcion}
          >
            <FormDialogBody>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                {conf.consecuencias.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </FormDialogBody>
            <FormDialogActions>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setConfirmar(null)}
              >
                Volver
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={() =>
                  run(() => eliminarLiquidacionBorrador(id), conf.ok, () =>
                    setConfirmar(null),
                  )
                }
              >
                {pending ? "Procesando…" : conf.boton}
              </Button>
            </FormDialogActions>
          </FormDialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
