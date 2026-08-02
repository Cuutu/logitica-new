"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import {
  generarLiquidacionCliente,
  getClienteLiquidacionSaldoAction,
  previewLiquidacionClienteAction,
} from "@/app/admin/liquidaciones/actions";
import { LiquidacionClienteActions } from "@/components/liquidaciones/liquidacion-cliente-actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { formatMoney } from "@/lib/liquidaciones/format";
import type { ClienteLiquidacionResumen } from "@/lib/liquidaciones/cliente-saldo";
import type { LiquidacionClientePreview } from "@/lib/liquidaciones/cliente-calc";
import { cn } from "@/lib/utils";

type Props = {
  clienteId: string;
  clienteNombre: string;
  liquidaciones?: ClienteLiquidacionResumen["liquidaciones"];
  porCobrar?: number;
  sinLiquidarCount?: number;
  sinLiquidarMonto?: number;
  triggerClassName?: string;
  triggerLabel?: string;
  showTriggerIcon?: boolean;
  hideAmountBadge?: boolean;
  /** Controlado: abrir desde “Ver entregas” u otra zona de la tarjeta. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  dialogTitle?: string;
};

function fmtShort(d: Date | string) {
  const date = typeof d === "string" ? new Date(`${d}T12:00:00`) : d;
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function LiquidacionResumen({
  preview,
  title = "Vista previa",
}: {
  preview: LiquidacionClientePreview;
  title?: string;
}) {
  return (
    <div className="rounded-xl border bg-muted/30 px-3 py-2.5 text-sm">
      <p className="font-medium">{title}</p>
      <ul className="mt-2 space-y-1">
        {preview.porZona.map((z) => (
          <li
            key={z.zonaNombre}
            className="flex items-center justify-between gap-3 tabular-nums"
          >
            <span>{z.zonaNombre}</span>
            <span className="font-medium">{z.cantidad}</span>
          </li>
        ))}
        {preview.porZona.length === 0 && preview.entregas === 0 ? (
          <li className="text-muted-foreground">Sin envíos nuevos</li>
        ) : null}
        {preview.saldoAnterior > 0 ? (
          <li className="flex items-center justify-between gap-3 tabular-nums">
            <span>Deuda</span>
            <span className="font-medium">{formatMoney(preview.saldoAnterior)}</span>
          </li>
        ) : null}
      </ul>
      <p className="mt-3 flex items-center justify-between gap-3 border-t pt-2 text-base font-bold tabular-nums">
        <span>Total</span>
        <span>{formatMoney(preview.totalACobrar)}</span>
      </p>
    </div>
  );
}

export function ClienteLiquidarSheet({
  clienteId,
  clienteNombre,
  liquidaciones: liquidacionesProp,
  porCobrar: porCobrarProp = 0,
  sinLiquidarCount: sinLiquidarCountProp,
  sinLiquidarMonto: sinLiquidarMontoProp,
  triggerClassName,
  triggerLabel = "Liquidar",
  showTriggerIcon = false,
  hideAmountBadge = false,
  open: openProp,
  onOpenChange: onOpenChangeProp,
  hideTrigger = false,
  dialogTitle = "Liquidar",
}: Props) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = onOpenChangeProp ?? setUncontrolledOpen;
  const [saldo, setSaldo] = useState<ClienteLiquidacionResumen | null>(null);
  const [preview, setPreview] = useState<LiquidacionClientePreview | null>(null);
  const [generada, setGenerada] = useState<LiquidacionClientePreview | null>(null);
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();
  const [previewPending, setPreviewPending] = useState(false);
  const [loadingSaldo, setLoadingSaldo] = useState(false);

  const liquidaciones = saldo?.liquidaciones ?? liquidacionesProp ?? [];
  const porCobrar = saldo?.porCobrar ?? porCobrarProp;
  const sinLiquidarCount = saldo?.sinLiquidarCount ?? sinLiquidarCountProp ?? 0;
  const sinLiquidarMonto = saldo?.sinLiquidarMonto ?? sinLiquidarMontoProp ?? 0;

  async function refreshSaldo() {
    const result = await getClienteLiquidacionSaldoAction(clienteId);
    if ("resumen" in result && result.resumen) {
      setSaldo(result.resumen);
    }
    return result;
  }

  async function loadPreview() {
    setPreviewPending(true);
    const result = await previewLiquidacionClienteAction({ clienteId });
    setPreviewPending(false);
    if ("error" in result && result.error) {
      setPreview(null);
      return;
    }
    if ("preview" in result && result.preview) {
      setPreview(result.preview);
    }
  }

  useEffect(() => {
    if (!open) {
      setSaldo(null);
      setPreview(null);
      setGenerada(null);
      return;
    }

    let cancelled = false;
    setLoadingSaldo(true);

    getClienteLiquidacionSaldoAction(clienteId).then((result) => {
      if (cancelled) return;
      setLoadingSaldo(false);
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      if (!("resumen" in result) || !result.resumen) return;
      setSaldo(result.resumen);
    });

    loadPreview();

    return () => {
      cancelled = true;
    };
  }, [open, clienteId]);

  function generar() {
    if (!preview) return;
    const resumenGenerado = preview;
    startTransition(async () => {
      const result = await generarLiquidacionCliente({
        clienteId,
        notas,
      });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      setGenerada(resumenGenerado);
      toast.success("Liquidación generada");
      setNotas("");
      router.refresh();
      await refreshSaldo();
      await loadPreview();
    });
  }

  const puedeGenerar =
    preview &&
    preview.totalACobrar > 0 &&
    !saldo?.borradorId;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            triggerClassName,
          )}
        >
          {showTriggerIcon ? (
            <Wallet className="size-4 shrink-0 opacity-90" aria-hidden />
          ) : null}
          {triggerLabel}
          {!hideAmountBadge && (sinLiquidarMonto > 0 || porCobrar > 0) ? (
            <span className="ml-1.5 tabular-nums opacity-90">
              · {formatMoney(sinLiquidarMonto + porCobrar)}
            </span>
          ) : null}
        </DialogTrigger>
      ) : null}

      <FormDialogContent
        icon={<Wallet />}
        title={dialogTitle}
        description={clienteNombre}
        showCloseButton
        className="sm:max-w-lg"
      >
        <FormDialogBody className="space-y-5">
          {loadingSaldo ? (
            <div className="h-20 animate-pulse rounded-xl bg-muted/50" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5">
                <p className="text-xs uppercase text-muted-foreground">
                  Sin liquidar
                </p>
                <p className="text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300">
                  {formatMoney(sinLiquidarMonto)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {sinLiquidarCount} entrega{sinLiquidarCount === 1 ? "" : "s"}
                </p>
              </div>
              {porCobrar > 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
                  <p className="text-xs uppercase text-muted-foreground">
                    Por cobrar
                  </p>
                  <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatMoney(porCobrar)}
                  </p>
                  <p className="text-xs text-muted-foreground">deuda anterior</p>
                </div>
              ) : null}
            </div>
          )}

          {saldo?.borradorId ? (
            <p className="rounded-xl border border-amber-200/60 bg-amber-50/50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
              Hay un borrador abierto — cerralo desde el historial antes de
              generar otra liquidación.
            </p>
          ) : null}

          {saldo && saldo.enviosSinLiquidar.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">Envíos nuevos sin liquidar</p>
              {saldo.porZona.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {saldo.porZona.map((z) => (
                    <Badge key={z.zonaNombre} variant="secondary" className="text-[10px]">
                      {z.cantidad}× {z.zonaNombre} · {formatMoney(z.subtotal)}
                    </Badge>
                  ))}
                </div>
              ) : null}
              <ul className="max-h-40 divide-y overflow-y-auto rounded-xl border text-sm">
                {saldo.enviosSinLiquidar.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <span className="min-w-0 truncate">
                      {e.destinatario}
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        · {e.zonaNombre} · {fmtShort(e.fecha)}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-xs font-medium">
                      {formatMoney(e.monto)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <AdminWriteOnly>
            <div className="space-y-3">
              <p className="text-sm font-medium">Generar liquidación</p>
              <div className="space-y-1.5">
                <Label htmlFor={`liq-notas-${clienteId}`}>Notas</Label>
                <Input
                  id={`liq-notas-${clienteId}`}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Opcional"
                  className="h-11"
                />
              </div>

              {generada ? (
                <LiquidacionResumen preview={generada} title="Liquidación generada" />
              ) : preview ? (
                <LiquidacionResumen preview={preview} />
              ) : previewPending ? (
                <p className="text-xs text-muted-foreground">Calculando vista previa…</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No hay envíos nuevos ni deuda pendiente.
                </p>
              )}

              {!generada ? (
                <Button
                  type="button"
                  className="h-11 w-full"
                  disabled={pending || !puedeGenerar}
                  onClick={generar}
                >
                  {pending ? "Generando..." : "Generar liquidación"}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  onClick={() => setGenerada(null)}
                >
                  Generar otra
                </Button>
              )}
            </div>
          </AdminWriteOnly>

          <div className="space-y-2">
            <p className="text-sm font-medium">Historial</p>
            {liquidaciones.length === 0 ? (
              <p className="rounded-xl bg-muted/40 px-3 py-4 text-center text-sm text-muted-foreground">
                Todavía no hay liquidaciones.
              </p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {liquidaciones.map((l) => (
                  <li
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium tabular-nums">
                        {formatMoney(l.totalACobrar)}
                        {l.saldoPendiente > 0 && l.saldoPendiente < l.totalACobrar ? (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            (pend. {formatMoney(l.saldoPendiente)})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {l.createdAt} · {l.entregas} entrega
                        {l.entregas === 1 ? "" : "s"}
                        {l.saldoAnterior > 0
                          ? ` · incl. deuda ${formatMoney(l.saldoAnterior)}`
                          : ""}
                        {l.montoPagado > 0
                          ? ` · pagado ${formatMoney(l.montoPagado)}`
                          : ""}
                      </p>
                    </div>
                    <LiquidacionClienteActions
                      id={l.id}
                      estado={l.estado}
                      saldoPendiente={l.saldoPendiente}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </FormDialogBody>

        <FormDialogActions>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => setOpen(false)}
          >
            Cerrar
          </Button>
        </FormDialogActions>
      </FormDialogContent>
    </Dialog>
  );
}
