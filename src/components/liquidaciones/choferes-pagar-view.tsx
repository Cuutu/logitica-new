"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { TarifasChoferTable } from "@/components/liquidaciones/tarifas-chofer-table";
import { LiquidacionActions } from "@/components/liquidaciones/liquidacion-actions";
import { GenerarLiquidacionSheet } from "@/components/liquidaciones/generar-liquidacion-sheet";
import { formatMoney } from "@/lib/liquidaciones/format";
import type { ChoferTrabajoSinLiquidar } from "@/lib/liquidaciones/chofer-saldo";
import type { EstadoLiquidacion } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { ListOrdered, Wallet } from "lucide-react";
import { saldoDireccionLabel } from "@/lib/liquidaciones/saldo";

export type ChoferTarifaRow = {
  choferId: string;
  nombre: string;
  montoPorEntrega: number;
  montoPorColecta: number;
};

export type ChoferLiquidacionListItem = {
  id: string;
  choferNombre: string;
  estado: EstadoLiquidacion;
  total: number;
  totalEntregas: number;
  totalCobrosRetenidos: number;
  saldoFinal: number;
  saldoDireccion: "PAGAR_CHOFER" | "DEVOLVER_LOGISTICA" | "COMPENSADA";
  entregas: number;
  fallidos: number;
  rutas: number;
  colectas: number;
  gastosExtras: { titulo: string; monto: number }[];
  periodoDesde: string;
  periodoHasta: string;
  pagadaAt: string | null;
  createdAt: string;
  lineas: {
    fecha: string;
    entregas: number;
    fallidos: number;
    monto: number;
  }[];
  cobrosRetenidos: {
    cobroId: string;
    destinatario: string;
    cobradoAt: string;
    medioPago: string | null;
    importe: number;
  }[];
};

const HISTORIAL_PREVIEW = 8;

function fmtShort(ymd: string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${ymd}T12:00:00`));
}

function fmtPeriodo(desde: string, hasta: string) {
  return `${fmtShort(desde)} – ${fmtShort(hasta)}`;
}

function textoEntregasColectas(entregas: number, colectas: number) {
  const parts: string[] = [];
  if (entregas > 0) {
    parts.push(`${entregas} entrega${entregas === 1 ? "" : "s"}`);
  }
  if (colectas > 0) {
    parts.push(`${colectas} colecta${colectas === 1 ? "" : "s"}`);
  }
  return parts.join(" y ") || "Sin movimientos";
}

function secondaryBtnClass() {
  return cn(
    "min-h-11 shrink touch-manipulation px-0.5 text-left text-sm font-medium",
    "text-muted-foreground underline-offset-2 hover:text-foreground hover:underline",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  );
}

export function ChoferesPagarView({
  choferesActivos,
  trabajo,
  pendientes,
  historial,
  tarifas,
}: {
  choferesActivos: number;
  trabajo: ChoferTrabajoSinLiquidar[];
  pendientes: ChoferLiquidacionListItem[];
  historial: ChoferLiquidacionListItem[];
  tarifas: ChoferTarifaRow[];
}) {
  const [focusTarifaId, setFocusTarifaId] = useState<string | null>(null);
  const [generar, setGenerar] = useState<ChoferTrabajoSinLiquidar | null>(null);
  const [detalleTrabajo, setDetalleTrabajo] =
    useState<ChoferTrabajoSinLiquidar | null>(null);
  const [detalleLiq, setDetalleLiq] =
    useState<ChoferLiquidacionListItem | null>(null);
  const [historialOpen, setHistorialOpen] = useState(false);

  const totals = useMemo(() => {
    const sinLiquidarMonto = trabajo
      .filter((t) => t.hasTarifa)
      .reduce((a, t) => a + t.totalEstimado, 0);
    const sinLiquidarEntregas = trabajo.reduce((a, t) => a + t.entregas, 0);
    const porPagarMonto = pendientes
      .filter((p) => p.saldoFinal > 0)
      .reduce((a, p) => a + p.saldoFinal, 0);
    const porDevolverMonto = pendientes
      .filter((p) => p.saldoFinal < 0)
      .reduce((a, p) => a + Math.abs(p.saldoFinal), 0);
    const abiertas = pendientes.length;
    const liquidadoMes = historial
      .filter((h) => {
        if (!h.pagadaAt) return false;
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, "0");
        return h.pagadaAt.startsWith(`${y}-${m}`);
      })
      .reduce((a, h) => a + Math.abs(h.saldoFinal), 0);
    return {
      sinLiquidarMonto,
      sinLiquidarEntregas,
      porPagarMonto,
      porDevolverMonto,
      abiertas,
      liquidadoMes,
      porPagarCount: pendientes.filter((p) => p.saldoFinal > 0).length,
    };
  }, [trabajo, pendientes, historial]);

  const historialVisible = historialOpen
    ? historial
    : historial.slice(0, HISTORIAL_PREVIEW);

  function irATarifa(choferId: string) {
    setFocusTarifaId(choferId);
    requestAnimationFrame(() => {
      document
        .getElementById(`tarifa-${choferId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <div className="space-y-5 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:space-y-6">
      <p className="text-sm text-muted-foreground">
        {choferesActivos} chofer{choferesActivos === 1 ? "" : "es"} activo
        {choferesActivos === 1 ? "" : "s"}
      </p>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="surface-card px-3.5 py-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Sin liquidar
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none text-amber-700 dark:text-amber-300 sm:text-2xl">
            {formatMoney(totals.sinLiquidarMonto)}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            {totals.sinLiquidarEntregas} entrega
            {totals.sinLiquidarEntregas === 1 ? "" : "s"} sin liquidar
          </p>
        </div>
        <div className="surface-card px-3.5 py-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            A pagar choferes
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none text-emerald-600 dark:text-emerald-400 sm:text-2xl">
            {formatMoney(totals.porPagarMonto)}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            {totals.porPagarCount} pendiente
            {totals.porPagarCount === 1 ? "" : "s"}
          </p>
        </div>
        <div className="surface-card px-3.5 py-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            A devolver
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none text-amber-700 dark:text-amber-300 sm:text-2xl">
            {formatMoney(totals.porDevolverMonto)}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            Choferes deben a logística
          </p>
        </div>
        <div className="surface-card px-3.5 py-3.5 sm:p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Abiertas / mes
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none sm:text-2xl">
            {totals.abiertas}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            Liquidado mes {formatMoney(totals.liquidadoMes)}
          </p>
        </div>
      </div>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold">Trabajo sin liquidar</h2>
        {trabajo.length === 0 ? (
          <div className="surface-card px-4 py-8 text-center text-sm text-muted-foreground">
            No hay rutas pendientes de liquidar.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {trabajo.map((t) => (
              <li key={t.choferId} className="surface-card p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 truncate text-[15px] font-semibold text-foreground">
                    {t.choferNombre}
                  </h3>
                  {t.hasTarifa ? (
                    <p className="shrink-0 text-base font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {formatMoney(t.totalEstimado)}
                    </p>
                  ) : null}
                </div>

                {t.hasTarifa ? (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t.entregas} entrega{t.entregas === 1 ? "" : "s"} sin
                      liquidar
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatMoney(t.montoPorEntrega)} por entrega ·{" "}
                      {formatMoney(t.montoPorColecta)} por colecta (al generar)
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        className={secondaryBtnClass()}
                        onClick={() => setDetalleTrabajo(t)}
                      >
                        Ver movimientos
                      </button>
                      <AdminWriteOnly>
                        <Button
                          type="button"
                          className="h-11 min-h-11 shrink-0 px-3.5 text-sm font-semibold"
                          onClick={() => setGenerar(t)}
                        >
                          Generar liquidación
                        </Button>
                      </AdminWriteOnly>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                      Tarifa pendiente de configuración
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {t.entregas} entrega{t.entregas === 1 ? "" : "s"} esperando
                      tarifa
                    </p>
                    <div className="mt-3 flex justify-end">
                      <AdminWriteOnly>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 min-h-11"
                          onClick={() => irATarifa(t.choferId)}
                        >
                          Configurar tarifa
                        </Button>
                      </AdminWriteOnly>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold">Pendientes de liquidar</h2>
        {pendientes.length === 0 ? (
          <div className="surface-card px-4 py-8 text-center text-sm text-muted-foreground">
            No hay liquidaciones abiertas.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {pendientes.map((l) => (
              <li key={l.id} className="surface-card p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-semibold">
                      {l.choferNombre}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {l.estado === "BORRADOR"
                        ? "Borrador — cerrar para liquidar"
                        : saldoDireccionLabel(
                            l.saldoDireccion,
                            Math.abs(l.saldoFinal),
                          )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {fmtPeriodo(l.periodoDesde, l.periodoHasta)}
                      {" · "}
                      {textoEntregasColectas(l.entregas, l.colectas)}
                      {l.totalCobrosRetenidos > 0
                        ? ` · cobros −${formatMoney(l.totalCobrosRetenidos)}`
                        : ""}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 text-base font-bold tabular-nums",
                      l.saldoFinal > 0 &&
                        "text-emerald-600 dark:text-emerald-400",
                      l.saldoFinal < 0 &&
                        "text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {formatMoney(Math.abs(l.saldoFinal))}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    className={secondaryBtnClass()}
                    onClick={() => setDetalleLiq(l)}
                  >
                    Ver detalle
                  </button>
                  <LiquidacionActions
                    id={l.id}
                    estado={l.estado}
                    hideEstadoBadge
                    saldoDireccion={l.saldoDireccion}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AdminWriteOnly>
        <TarifasChoferTable
          rows={tarifas}
          defaultOpen={false}
          focusChoferId={focusTarifaId}
        />
      </AdminWriteOnly>

      <section className="surface-card overflow-hidden">
        <div className="border-b px-3.5 py-2.5">
          <h2 className="text-sm font-semibold">Historial</h2>
          <p className="text-xs text-muted-foreground">Solo liquidaciones pagadas</p>
        </div>
        {historial.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Todavía no hay pagos registrados.
          </p>
        ) : (
          <>
            <ul className="divide-y">
              {historialVisible.map((l) => (
                <li
                  key={l.id}
                  className="flex items-start justify-between gap-3 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">
                        {l.choferNombre}
                      </p>
                      <Badge variant="secondary" className="text-[10px]">
                        Pagada
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {fmtPeriodo(l.periodoDesde, l.periodoHasta)}
                      {" · "}
                      {textoEntregasColectas(l.entregas, l.colectas)}
                      {l.totalCobrosRetenidos > 0
                        ? ` · cobros −${formatMoney(l.totalCobrosRetenidos)}`
                        : ""}
                      {l.pagadaAt
                        ? ` · Pagada ${fmtShort(l.pagadaAt)}`
                        : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {saldoDireccionLabel(
                        l.saldoDireccion,
                        Math.abs(l.saldoFinal),
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <p className="text-sm font-semibold tabular-nums">
                      {formatMoney(Math.abs(l.saldoFinal))}
                    </p>
                    <button
                      type="button"
                      className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                      onClick={() => setDetalleLiq(l)}
                    >
                      Ver
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {historial.length > HISTORIAL_PREVIEW && !historialOpen ? (
              <div className="border-t px-3.5 py-2.5">
                <button
                  type="button"
                  className="w-full text-center text-sm font-medium text-primary hover:underline"
                  onClick={() => setHistorialOpen(true)}
                >
                  Ver historial completo ({historial.length})
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {generar ? (
        <GenerarLiquidacionSheet
          open={!!generar}
          onOpenChange={(v) => {
            if (!v) setGenerar(null);
          }}
          choferId={generar.choferId}
          choferNombre={generar.choferNombre}
          defaultDesde={generar.periodoDesde}
          defaultHasta={generar.periodoHasta}
        />
      ) : null}

      <Dialog
        open={!!detalleTrabajo}
        onOpenChange={(v) => {
          if (!v) setDetalleTrabajo(null);
        }}
      >
        {detalleTrabajo ? (
          <FormDialogContent
            icon={<ListOrdered />}
            title="Movimientos"
            description={detalleTrabajo.choferNombre}
            showCloseButton
          >
            <FormDialogBody className="space-y-2">
              {detalleTrabajo.movimientos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin movimientos</p>
              ) : (
                <ul className="max-h-[50dvh] divide-y overflow-y-auto rounded-xl border text-sm">
                  {detalleTrabajo.movimientos.map((m) => (
                    <li
                      key={m.rutaId}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <span className="min-w-0 text-muted-foreground">
                        {fmtShort(m.fecha)}
                        {" · "}
                        {m.entregas} entrega{m.entregas === 1 ? "" : "s"}
                        {m.fallidos > 0
                          ? ` · ${m.fallidos} fallido${m.fallidos === 1 ? "" : "s"}`
                          : ""}
                      </span>
                      <span className="shrink-0 tabular-nums font-medium">
                        {detalleTrabajo.hasTarifa
                          ? formatMoney(m.monto)
                          : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </FormDialogBody>
            <FormDialogActions>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={() => setDetalleTrabajo(null)}
              >
                Cerrar
              </Button>
            </FormDialogActions>
          </FormDialogContent>
        ) : null}
      </Dialog>

      <Dialog
        open={!!detalleLiq}
        onOpenChange={(v) => {
          if (!v) setDetalleLiq(null);
        }}
      >
        {detalleLiq ? (
          <FormDialogContent
            icon={<Wallet />}
            title="Detalle liquidación"
            description={detalleLiq.choferNombre}
            showCloseButton
          >
            <FormDialogBody className="space-y-3">
              <div className="rounded-xl border bg-muted/30 px-3 py-2.5 text-sm">
                <p className="font-medium">
                  {saldoDireccionLabel(
                    detalleLiq.saldoDireccion,
                    Math.abs(detalleLiq.saldoFinal),
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fmtPeriodo(detalleLiq.periodoDesde, detalleLiq.periodoHasta)}
                  {" · "}
                  {textoEntregasColectas(
                    detalleLiq.entregas,
                    detalleLiq.colectas,
                  )}
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted-foreground">Entregas</dt>
                  <dd className="text-right tabular-nums font-medium">
                    {formatMoney(detalleLiq.totalEntregas)}
                  </dd>
                  <dt className="text-muted-foreground">Cobros retenidos</dt>
                  <dd className="text-right tabular-nums font-medium text-amber-700 dark:text-amber-300">
                    −{formatMoney(detalleLiq.totalCobrosRetenidos)}
                  </dd>
                  <dt className="text-muted-foreground">Ajustes</dt>
                  <dd className="text-right tabular-nums font-medium">
                    {formatMoney(
                      detalleLiq.gastosExtras.reduce((a, g) => a + g.monto, 0),
                    )}
                  </dd>
                  <dt className="font-medium">Saldo final</dt>
                  <dd className="text-right tabular-nums font-semibold">
                    {formatMoney(Math.abs(detalleLiq.saldoFinal))}
                  </dd>
                </dl>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Entregas incluidas
                </p>
                <ul className="max-h-[20dvh] divide-y overflow-y-auto rounded-xl border text-sm">
                  {detalleLiq.lineas.length === 0 ? (
                    <li className="px-3 py-2.5 text-muted-foreground">
                      Sin entregas en esta liquidación
                    </li>
                  ) : (
                    detalleLiq.lineas.map((linea, i) => (
                      <li
                        key={`${detalleLiq.id}-${i}`}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <span className="text-muted-foreground">
                          {fmtShort(linea.fecha)}
                          {" · "}
                          {linea.entregas} entrega
                          {linea.entregas === 1 ? "" : "s"}
                          {linea.fallidos > 0
                            ? ` · ${linea.fallidos} fall.`
                            : ""}
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatMoney(linea.monto)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Dinero cobrado por el chofer
                </p>
                <ul className="max-h-[20dvh] divide-y overflow-y-auto rounded-xl border text-sm">
                  {detalleLiq.cobrosRetenidos.length === 0 ? (
                    <li className="px-3 py-2.5 text-muted-foreground">
                      Sin cobros retenidos
                    </li>
                  ) : (
                    detalleLiq.cobrosRetenidos.map((c) => (
                      <li
                        key={c.cobroId}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <span className="min-w-0 truncate text-muted-foreground">
                          {fmtShort(c.cobradoAt)}
                          {" · "}
                          {c.destinatario}
                          {c.medioPago ? ` · ${c.medioPago}` : ""}
                        </span>
                        <span className="shrink-0 tabular-nums font-medium text-amber-700 dark:text-amber-300">
                          −{formatMoney(c.importe)}
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              {detalleLiq.gastosExtras.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ajustes
                  </p>
                  <ul className="divide-y overflow-hidden rounded-xl border text-sm">
                    {detalleLiq.gastosExtras.map((g, i) => (
                      <li
                        key={`${detalleLiq.id}-gasto-${i}`}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <span className="min-w-0 truncate text-muted-foreground">
                          {g.titulo}
                        </span>
                        <span className="shrink-0 tabular-nums font-medium">
                          {formatMoney(g.monto)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </FormDialogBody>
            <FormDialogActions>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full"
                onClick={() => setDetalleLiq(null)}
              >
                Cerrar
              </Button>
            </FormDialogActions>
          </FormDialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
