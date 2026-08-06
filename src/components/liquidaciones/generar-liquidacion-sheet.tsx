"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import {
  DateRangePicker,
  formatYmdLocal,
} from "@/components/ui/date-range-picker";
import {
  generarLiquidacion,
  previewLiquidacionAction,
} from "@/app/admin/liquidaciones/actions";
import { formatMoney } from "@/lib/liquidaciones/format";

type GastoDraft = { id: string; titulo: string; monto: string };

type PreviewView = {
  choferNombre: string;
  entregas: number;
  colectas: number;
  fallidos: number;
  rutas: number;
  total: number;
  montoPorEntrega: number;
  montoPorColecta: number;
  montoEntregas: number;
  montoColectas: number;
  montoGastos: number;
  totalEntregas: number;
  totalCobrosRetenidos: number;
  saldoFinal: number;
  saldoDireccion: "PAGAR_CHOFER" | "DEVOLVER_LOGISTICA" | "COMPENSADA";
  saldoLabel: string;
  gastosExtras: { titulo: string; monto: number }[];
  periodoDesde: string;
  periodoHasta: string;
  cobrosRetenidos: {
    cobroId: string;
    envioId: string;
    destinatario: string;
    cobradoAt: string;
    pagador: string | null;
    medioPago: string | null;
    importe: number;
  }[];
};

function weekRange() {
  const h = new Date();
  const day = h.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const lunes = new Date(h.getFullYear(), h.getMonth(), h.getDate() - diff);
  const domingo = new Date(
    lunes.getFullYear(),
    lunes.getMonth(),
    lunes.getDate() + 6,
  );
  return {
    desde: formatYmdLocal(lunes),
    hasta: formatYmdLocal(domingo),
  };
}

function fmtPeriodo(desde: string, hasta: string) {
  const fmt = (ymd: string) =>
    new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(`${ymd}T12:00:00`));
  return `${fmt(desde)} – ${fmt(hasta)}`;
}

function newGasto(): GastoDraft {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    titulo: "",
    monto: "",
  };
}

export function GenerarLiquidacionSheet({
  open,
  onOpenChange,
  choferId,
  choferNombre,
  defaultDesde,
  defaultHasta,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  choferId: string;
  choferNombre: string;
  defaultDesde?: string | null;
  defaultHasta?: string | null;
}) {
  const router = useRouter();
  const fallback = weekRange();
  const [desde, setDesde] = useState(defaultDesde || fallback.desde);
  const [hasta, setHasta] = useState(defaultHasta || fallback.hasta);
  const [colectas, setColectas] = useState("0");
  const [gastos, setGastos] = useState<GastoDraft[]>([]);
  const [notas, setNotas] = useState("");
  const [preview, setPreview] = useState<PreviewView | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [pending, startTransition] = useTransition();

  const colectasNum = Math.max(0, Math.floor(Number(colectas) || 0));

  const gastosPayload = useMemo(
    () =>
      gastos
        .map((g) => ({
          titulo: g.titulo.trim(),
          monto: Number(g.monto),
        }))
        .filter((g) => g.titulo && Number.isFinite(g.monto) && g.monto !== 0),
    [gastos],
  );

  useEffect(() => {
    if (!open) return;
    setDesde(defaultDesde || fallback.desde);
    setHasta(defaultHasta || fallback.hasta);
    setColectas("0");
    setGastos([]);
    setNotas("");
    setPreview(null);
    setPreviewError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open/chofer
  }, [open, choferId, defaultDesde, defaultHasta]);

  useEffect(() => {
    if (!open || !choferId || !desde || !hasta) return;

    let cancelled = false;
    setLoadingPreview(true);
    setPreviewError(null);

    previewLiquidacionAction({
      choferId,
      periodoDesde: desde,
      periodoHasta: hasta,
      colectas: colectasNum,
      gastosExtras: gastosPayload,
    }).then((result) => {
      if (cancelled) return;
      setLoadingPreview(false);
      if ("error" in result && result.error) {
        setPreview(null);
        setPreviewError(result.error);
        return;
      }
      if ("preview" in result && result.preview) {
        setPreview(result.preview as PreviewView);
        setPreviewError(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, choferId, desde, hasta, colectasNum, gastosPayload]);

  function confirmar() {
    const hasMov =
      preview &&
      (preview.rutas > 0 || preview.cobrosRetenidos.length > 0);
    if (!hasMov || pending) return;
    startTransition(async () => {
      const result = await generarLiquidacion({
        choferId,
        periodoDesde: desde,
        periodoHasta: hasta,
        notas,
        colectas: colectasNum,
        gastosExtras: gastosPayload,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Liquidación generada");
      onOpenChange(false);
      router.refresh();
    });
  }

  const canConfirm =
    !!preview &&
    (preview.rutas > 0 || preview.cobrosRetenidos.length > 0) &&
    !pending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <FormDialogContent
        icon={<Wallet />}
        title="Generar liquidación"
        description={choferNombre}
        showCloseButton
        className="sm:max-w-md"
      >
        <FormDialogBody className="space-y-4">
          <DateRangePicker
            id={`liq-periodo-${choferId}`}
            label="Período"
            desde={desde}
            hasta={hasta}
            disabled={pending}
            triggerClassName="h-11"
            onChange={({ desde: d, hasta: h }) => {
              setDesde(d);
              setHasta(h);
            }}
          />

          <div className="space-y-1.5">
            <Label htmlFor={`liq-colectas-${choferId}`}>Colectas</Label>
            <Input
              id={`liq-colectas-${choferId}`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={colectas}
              onChange={(e) => setColectas(e.target.value)}
              placeholder="Ej: 3"
              className="h-11"
              disabled={pending}
            />
            <p className="text-xs text-muted-foreground">
              Cuántas colectas hizo el repartidor. Se multiplican por la tarifa
              por colecta.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Ajustes</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5"
                disabled={pending}
                onClick={() => setGastos((prev) => [...prev, newGasto()])}
              >
                <Plus className="size-3.5" aria-hidden />
                Ajuste
              </Button>
            </div>

            {gastos.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Opcional. Monto positivo suma al chofer; negativo resta.
              </p>
            ) : (
              <ul className="space-y-2">
                {gastos.map((g) => (
                  <li
                    key={g.id}
                    className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/20 p-2"
                  >
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[1fr_7rem]">
                      <Input
                        value={g.titulo}
                        onChange={(e) =>
                          setGastos((prev) =>
                            prev.map((x) =>
                              x.id === g.id
                                ? { ...x, titulo: e.target.value }
                                : x,
                            ),
                          )
                        }
                        placeholder="Motivo"
                        className="h-11"
                        disabled={pending}
                        aria-label="Motivo del ajuste"
                      />
                      <Input
                        type="number"
                        step={100}
                        inputMode="decimal"
                        value={g.monto}
                        onChange={(e) =>
                          setGastos((prev) =>
                            prev.map((x) =>
                              x.id === g.id
                                ? { ...x, monto: e.target.value }
                                : x,
                            ),
                          )
                        }
                        placeholder="$"
                        className="h-11"
                        disabled={pending}
                        aria-label="Monto del ajuste"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="mt-0.5 size-11 shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={pending}
                      aria-label="Quitar ajuste"
                      onClick={() =>
                        setGastos((prev) => prev.filter((x) => x.id !== g.id))
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {loadingPreview ? (
            <div className="h-28 animate-pulse rounded-xl bg-muted/50" />
          ) : previewError ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-sm text-amber-800 dark:text-amber-100">
              {previewError}
            </p>
          ) : preview &&
            preview.rutas === 0 &&
            preview.cobrosRetenidos.length === 0 ? (
            <p className="rounded-xl bg-muted/40 px-3 py-4 text-center text-sm text-muted-foreground">
              No hay operaciones elegibles en este período.
            </p>
          ) : preview ? (
            <div className="space-y-3 rounded-xl border bg-muted/30 px-3 py-3 text-sm">
              <div>
                <p className="font-medium">Chofer: {preview.choferNombre}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Período:{" "}
                  {fmtPeriodo(preview.periodoDesde, preview.periodoHasta)}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Entregas
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {preview.entregas > 0 ? (
                    <li className="flex items-center justify-between gap-3 tabular-nums">
                      <span>
                        {preview.entregas} entrega
                        {preview.entregas === 1 ? "" : "s"} ×{" "}
                        {formatMoney(preview.montoPorEntrega)}
                      </span>
                      <span className="font-medium">
                        {formatMoney(preview.montoEntregas)}
                      </span>
                    </li>
                  ) : (
                    <li className="text-xs text-muted-foreground">
                      Sin entregas en el período
                    </li>
                  )}
                  {preview.colectas > 0 ? (
                    <li className="flex items-center justify-between gap-3 tabular-nums">
                      <span>
                        {preview.colectas} colecta
                        {preview.colectas === 1 ? "" : "s"} ×{" "}
                        {formatMoney(preview.montoPorColecta)}
                      </span>
                      <span className="font-medium">
                        {formatMoney(preview.montoColectas)}
                      </span>
                    </li>
                  ) : null}
                </ul>
              </div>

              {preview.cobrosRetenidos.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Dinero cobrado por el chofer
                  </p>
                  <ul className="mt-1.5 max-h-36 space-y-1.5 overflow-y-auto">
                    {preview.cobrosRetenidos.map((c) => (
                      <li
                        key={c.cobroId}
                        className="flex items-start justify-between gap-3 text-xs tabular-nums"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {c.destinatario}
                          </span>
                          <span className="text-muted-foreground">
                            {c.cobradoAt}
                            {c.medioPago ? ` · ${c.medioPago}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 font-medium text-amber-700 dark:text-amber-300">
                          −{formatMoney(c.importe)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {preview.gastosExtras.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ajustes
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {preview.gastosExtras.map((g) => (
                      <li
                        key={`${g.titulo}-${g.monto}`}
                        className="flex items-center justify-between gap-3 tabular-nums"
                      >
                        <span className="min-w-0 truncate">{g.titulo}</span>
                        <span className="shrink-0 font-medium">
                          {formatMoney(g.monto)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="space-y-1 border-t pt-2">
                <p className="flex justify-between gap-3 tabular-nums text-xs text-muted-foreground">
                  <span>Total entregas</span>
                  <span>{formatMoney(preview.totalEntregas)}</span>
                </p>
                <p className="flex justify-between gap-3 tabular-nums text-xs text-muted-foreground">
                  <span>Cobros retenidos</span>
                  <span>
                    −{formatMoney(preview.totalCobrosRetenidos)}
                  </span>
                </p>
                {preview.montoGastos !== 0 ? (
                  <p className="flex justify-between gap-3 tabular-nums text-xs text-muted-foreground">
                    <span>Ajustes</span>
                    <span>{formatMoney(preview.montoGastos)}</span>
                  </p>
                ) : null}
                <p className="flex items-center justify-between gap-3 pt-1 text-base font-bold tabular-nums">
                  <span>Saldo final</span>
                  <span>{formatMoney(Math.abs(preview.saldoFinal))}</span>
                </p>
                <p className="text-xs leading-snug text-muted-foreground">
                  {preview.saldoLabel}
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor={`liq-notas-${choferId}`}>Notas (opcional)</Label>
            <Input
              id={`liq-notas-${choferId}`}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Semana, adelanto, etc."
              className="h-11"
              disabled={pending}
            />
          </div>
        </FormDialogBody>

        <FormDialogActions className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            className="h-11 w-full font-semibold"
            disabled={!canConfirm || loadingPreview}
            onClick={confirmar}
          >
            {pending
              ? "Generando…"
              : preview
                ? `Generar · saldo ${formatMoney(Math.abs(preview.saldoFinal))}`
                : "Generar liquidación"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
        </FormDialogActions>
      </FormDialogContent>
    </Dialog>
  );
}
