"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  asignarEnviosAChofer,
  desasignarEnvios,
  reasignarEnviosAChofer,
  updateEnvioEstado,
} from "@/app/admin/envios/actions";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { DiaPlanToggle } from "@/components/asignacion/dia-plan-toggle";
import { diaPlanFrase, type DiaPlan } from "@/lib/asignacion/dia-plan";

type ChoferOption = { id: string; nombre: string };

export type AsignarChoferEnvioTarget = {
  id: string;
  barrio: string;
  calle: string;
  estado: EstadoEnvio;
  choferId?: string | null;
};

export type AsignarChoferResult = {
  envioIds: string[];
  choferId: string;
  choferNombre: string;
};

export function AsignarChoferEnvioDialog({
  envio,
  envioIds,
  choferes,
  open,
  onOpenChange,
  onAssigned,
  /** Bulk incluye ASIGNADO → reasignar en vez de asignar. */
  mode = "asignar",
  defaultDia = "hoy",
}: {
  envio?: AsignarChoferEnvioTarget | null;
  /** Bulk: varios IDs. Si hay más de 1, usa asignarEnviosAChofer. */
  envioIds?: string[];
  choferes: ChoferOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAssigned?: (result: AsignarChoferResult) => void;
  mode?: "asignar" | "reasignar";
  /** Día preseleccionado (p. ej. Rutas → Mañana). El operador lo puede cambiar. */
  defaultDia?: DiaPlan;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dia, setDia] = useState<DiaPlan>(defaultDia);

  const bulkIds =
    envioIds && envioIds.length > 0
      ? envioIds
      : envio
        ? [envio.id]
        : [];
  /** Selección múltiple (barra): siempre bulk action, aunque sea 1. */
  const useBulkAction = Boolean(envioIds && envioIds.length > 0);
  const isBulk = useBulkAction && bulkIds.length > 1;
  const isReasignar = mode === "reasignar" || (!useBulkAction && envio?.estado === "ASIGNADO");

  const puedeVolverPendiente =
    !useBulkAction && envio != null && envio.estado !== "PENDIENTE";
  const puedeDesasignarBulk =
    useBulkAction && mode === "reasignar" && bulkIds.length > 0;

  function assign(choferId: string) {
    if (bulkIds.length === 0 || pending) return;

    const chofer = choferes.find((c) => c.id === choferId);
    const choferNombre = chofer?.nombre ?? "chofer";
    const paraDia = dia === "manana" ? ` para ${diaPlanFrase(dia)}` : "";

    toast.success(
      (useBulkAction
        ? `${bulkIds.length} envío${bulkIds.length === 1 ? "" : "s"} ${isReasignar ? "reasignado" : "asignado"}${bulkIds.length === 1 ? "" : "s"} a ${choferNombre}`
        : isReasignar
          ? `Reasignado a ${choferNombre}`
          : `Asignado a ${choferNombre}`) + paraDia,
    );
    onOpenChange(false);
    onAssigned?.({
      envioIds: bulkIds,
      choferId,
      choferNombre,
    });

    startTransition(async () => {
      const result = useBulkAction
        ? isReasignar
          ? await reasignarEnviosAChofer({
              choferId,
              envioIds: bulkIds,
              dia,
            })
          : await asignarEnviosAChofer({
              choferId,
              envioIds: bulkIds,
              dia,
            })
        : await updateEnvioEstado({
            envioId: bulkIds[0]!,
            estado: "ASIGNADO",
            choferId,
            dia,
          });

      if (result.error) {
        toast.error(result.error);
        onAssigned?.({
          envioIds: bulkIds,
          choferId: "",
          choferNombre: "",
        });
        void router.refresh();
        return;
      }

      void router.refresh();
    });
  }

  function volverPendiente() {
    if (pending) return;

    if (puedeDesasignarBulk) {
      toast.success(
        `${bulkIds.length} envío${bulkIds.length === 1 ? "" : "s"} desasignado${bulkIds.length === 1 ? "" : "s"}`,
      );
      onOpenChange(false);
      onAssigned?.({
        envioIds: bulkIds,
        choferId: "",
        choferNombre: "",
      });

      startTransition(async () => {
        const result = await desasignarEnvios({ envioIds: bulkIds });
        if (result.error) {
          toast.error(result.error);
          onAssigned?.({
            envioIds: bulkIds,
            choferId: "rollback",
            choferNombre: "",
          });
          void router.refresh();
          return;
        }
        void router.refresh();
      });
      return;
    }

    if (!envio || isBulk) return;

    startTransition(async () => {
      const result =
        envio.estado === "ASIGNADO"
          ? await desasignarEnvios({ envioIds: [envio.id] })
          : await updateEnvioEstado({
              envioId: envio.id,
              estado: "PENDIENTE",
            });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Envío no asignado");
      onOpenChange(false);
      onAssigned?.({
        envioIds: [envio.id],
        choferId: "",
        choferNombre: "",
      });
      void router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[min(85dvh,520px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-sm"
        showCloseButton
      >
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
          <DialogTitle>
            {useBulkAction
              ? `${isReasignar ? "Reasignar" : "Asignar"} ${bulkIds.length} envío${bulkIds.length === 1 ? "" : "s"}`
              : isReasignar
                ? "Reasignar chofer"
                : "Asignar chofer"}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed sm:text-sm">
            {useBulkAction ? (
              isReasignar
                ? "Elegí el nuevo chofer o desasigná los seleccionados."
                : "Elegí quién reparte estos envíos."
            ) : envio ? (
              <>
                <span className="font-medium text-foreground">
                  {envio.barrio}
                </span>
                <span className="block truncate">{envio.calle}</span>
              </>
            ) : (
              "Elegí quién reparte este envío."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {choferes.length > 0 ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-muted-foreground">
                ¿Para qué día?
              </span>
              <DiaPlanToggle value={dia} onChange={setDia} disabled={pending} />
            </div>
          ) : null}
          {choferes.length === 0 ? (
            <p className="px-1 py-6 text-center text-sm text-muted-foreground">
              No hay choferes activos.
            </p>
          ) : (
            <ul className="space-y-2">
              {choferes.map((chofer) => {
                const selected =
                  !useBulkAction && dia === "hoy" && envio?.choferId === chofer.id;
                return (
                  <li key={chofer.id}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => assign(chofer.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors touch-manipulation",
                        "hover:border-primary/30 hover:bg-primary/5 active:bg-primary/10",
                        selected && "border-primary/40 bg-primary/5",
                        pending && "opacity-60",
                      )}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Truck className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {chofer.nombre}
                        </span>
                        {selected ? (
                          <span className="text-xs text-muted-foreground">
                            Asignado ahora
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {puedeVolverPendiente || puedeDesasignarBulk ? (
            <button
              type="button"
              disabled={pending}
              onClick={volverPendiente}
              className={cn(
                "mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 py-3 text-sm font-medium text-muted-foreground transition-colors touch-manipulation",
                "hover:border-muted-foreground/40 hover:bg-muted/40 hover:text-foreground",
                pending && "opacity-60",
              )}
            >
              <RotateCcw className="size-4 shrink-0" aria-hidden />
              {puedeDesasignarBulk
                ? "Desasignar seleccionados"
                : "Volver a No asignado"}
            </button>
          ) : null}
        </div>

        <div className="shrink-0 border-t p-3">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
