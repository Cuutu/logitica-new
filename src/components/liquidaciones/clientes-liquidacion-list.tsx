"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClienteLiquidarSheet } from "@/components/clientes/cliente-liquidar-sheet";
import { formatMoney } from "@/lib/liquidaciones/format";
import type {
  ClienteLiquidacionResumen,
  ClienteLiquidacionRow,
} from "@/lib/liquidaciones/cliente-saldo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type FiltroCobrar = "todos" | "liquidar" | "cobro";

function fmtShort(d: Date | string) {
  const date = typeof d === "string" ? new Date(`${d}T12:00:00`) : d;
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function liquidacionesPendientesCobro(
  liquidaciones: ClienteLiquidacionRow[],
) {
  return liquidaciones.filter(
    (l) => l.estado === "CERRADA" && l.saldoPendiente > 0,
  );
}

export function ClientesLiquidacionList({
  clientes,
}: {
  clientes: ClienteLiquidacionResumen[];
}) {
  const [filtro, setFiltro] = useState<FiltroCobrar>("todos");

  const totals = useMemo(() => {
    const totalSinLiquidar = clientes.reduce(
      (a, c) => a + c.sinLiquidarMonto,
      0,
    );
    const totalSinLiquidarCount = clientes.reduce(
      (a, c) => a + c.sinLiquidarCount,
      0,
    );
    const totalPorCobrar = clientes.reduce((a, c) => a + c.porCobrar, 0);
    const liquidacionesPendientesCount = clientes.reduce(
      (a, c) => a + liquidacionesPendientesCobro(c.liquidaciones).length,
      0,
    );
    return {
      totalSinLiquidar,
      totalSinLiquidarCount,
      totalPorCobrar,
      liquidacionesPendientesCount,
    };
  }, [clientes]);

  const filtered = useMemo(() => {
    if (filtro === "liquidar") {
      return clientes.filter((c) => c.sinLiquidarCount > 0);
    }
    if (filtro === "cobro") {
      return clientes.filter((c) => c.porCobrar > 0);
    }
    return clientes.filter(
      (c) => c.sinLiquidarCount > 0 || c.porCobrar > 0,
    );
  }, [clientes, filtro]);

  function toggleFiltro(next: "liquidar" | "cobro") {
    setFiltro((prev) => (prev === next ? "todos" : next));
  }

  const emptyMessage =
    filtro === "liquidar"
      ? "No hay tiendas con entregas pendientes de liquidar."
      : filtro === "cobro"
        ? "No hay liquidaciones pendientes de cobro."
        : "No hay tiendas con envíos sin liquidar ni facturas pendientes.";

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => toggleFiltro("liquidar")}
          aria-pressed={filtro === "liquidar"}
          className={cn(
            "surface-card touch-manipulation px-3.5 py-3.5 text-left transition-colors sm:p-4",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            filtro === "liquidar"
              ? "border-amber-500/50 ring-2 ring-amber-500/35"
              : "hover:border-border",
          )}
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Pendiente de liquidar
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none text-amber-700 dark:text-amber-300 sm:text-2xl">
            {formatMoney(totals.totalSinLiquidar)}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            {totals.totalSinLiquidarCount} entrega
            {totals.totalSinLiquidarCount === 1 ? "" : "s"} sin liquidar
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleFiltro("cobro")}
          aria-pressed={filtro === "cobro"}
          className={cn(
            "surface-card touch-manipulation px-3.5 py-3.5 text-left transition-colors sm:p-4",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            filtro === "cobro"
              ? "border-emerald-500/50 ring-2 ring-emerald-500/35"
              : "hover:border-border",
          )}
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Pendiente de cobro
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums leading-none text-emerald-600 dark:text-emerald-400 sm:text-2xl">
            {formatMoney(totals.totalPorCobrar)}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
            {totals.liquidacionesPendientesCount} liquidación
            {totals.liquidacionesPendientesCount === 1 ? "" : "es"} pendiente
            {totals.liquidacionesPendientesCount === 1 ? "" : "s"}
          </p>
        </button>
      </div>

      <p className="text-sm tabular-nums text-muted-foreground">
        {filtered.length} tienda{filtered.length === 1 ? "" : "s"}
        {filtro === "liquidar"
          ? " · sin liquidar"
          : filtro === "cobro"
            ? " · por cobrar"
            : ""}
      </p>

      {filtered.length === 0 ? (
        <div className="surface-card px-4 py-10 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </div>
      ) : (
        <>
          <ul className="space-y-2.5 md:hidden">
            {filtered.map((c) => (
              <ClienteLiquidacionCard key={c.clienteId} cliente={c} />
            ))}
          </ul>

          <div className="surface-card hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tienda</TableHead>
                  <TableHead>Sin liquidar</TableHead>
                  <TableHead>Por cobrar</TableHead>
                  <TableHead>Últimos envíos</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.clienteId}>
                    <TableCell className="font-medium">
                      <div className="flex flex-wrap items-center gap-2">
                        {c.clienteNombre}
                        {c.borradorId ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Borrador
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {c.sinLiquidarCount > 0 ? (
                        <span>
                          {c.sinLiquidarCount} ·{" "}
                          <span className="font-medium text-amber-700 dark:text-amber-300">
                            {formatMoney(c.sinLiquidarMonto)}
                          </span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {c.porCobrar > 0 ? (
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          {formatMoney(c.porCobrar)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {c.ultimosEnvios.length > 0 ? (
                        <ul className="space-y-0.5 text-xs text-muted-foreground">
                          {c.ultimosEnvios.slice(0, 3).map((e) => (
                            <li key={e.id} className="truncate">
                              {e.destinatario} · {e.zonaNombre} ·{" "}
                              {fmtShort(e.fecha)} · {formatMoney(e.monto)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <ClienteLiquidarSheet
                        clienteId={c.clienteId}
                        clienteNombre={c.clienteNombre}
                        liquidaciones={c.liquidaciones}
                        porCobrar={c.porCobrar}
                        sinLiquidarCount={c.sinLiquidarCount}
                        sinLiquidarMonto={c.sinLiquidarMonto}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

function secondaryActionClassName() {
  return cn(
    "min-h-11 shrink touch-manipulation px-0.5 text-left text-sm font-medium",
    "text-muted-foreground underline-offset-2 hover:text-foreground hover:underline",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  );
}

function ClienteLiquidacionCard({
  cliente: c,
}: {
  cliente: ClienteLiquidacionResumen;
}) {
  const [open, setOpen] = useState(false);
  const [sheetTitle, setSheetTitle] = useState("Liquidar");

  const hasSinLiquidar = c.sinLiquidarCount > 0;
  const pendientesCobro = liquidacionesPendientesCobro(c.liquidaciones);
  const hasPorCobrar = c.porCobrar > 0 && pendientesCobro.length > 0;
  const liqPrincipal = pendientesCobro[0] ?? null;
  const previewEnvios = c.ultimosEnvios.slice(0, 3);
  const hasMoreEnvios = c.sinLiquidarCount > 3;

  function openSheet(title: string) {
    setSheetTitle(title);
    setOpen(true);
  }

  return (
    <li className="surface-card overflow-hidden p-3.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <h3 className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-snug text-foreground">
          {c.clienteNombre}
        </h3>
        {c.borradorId ? (
          <Badge variant="secondary" className="shrink-0 text-[10px]">
            Borrador
          </Badge>
        ) : null}
      </div>

      {hasSinLiquidar ? (
        <section className="mt-3 space-y-2.5" aria-label="Entregas sin liquidar">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {c.sinLiquidarCount}
              </span>{" "}
              entrega{c.sinLiquidarCount === 1 ? "" : "s"} sin liquidar
            </p>
            <p className="shrink-0 text-base font-bold tabular-nums leading-snug text-amber-700 dark:text-amber-300">
              {formatMoney(c.sinLiquidarMonto)}
            </p>
          </div>

          {previewEnvios.length > 0 ? (
            <ul className="space-y-1 border-t border-border/50 pt-2.5">
              {previewEnvios.map((e) => (
                <li
                  key={e.id}
                  className="flex items-baseline justify-between gap-2 text-xs leading-snug"
                >
                  <span className="min-w-0 truncate text-muted-foreground">
                    <span className="text-foreground/90">{e.destinatario}</span>
                    {" · "}
                    {e.zonaNombre}
                    {" · "}
                    {fmtShort(e.fecha)}
                  </span>
                  <span className="shrink-0 tabular-nums text-foreground/80">
                    {formatMoney(e.monto)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          <div
            className={cn(
              "flex items-center gap-2",
              hasMoreEnvios ? "justify-between" : "justify-end",
            )}
          >
            {hasMoreEnvios ? (
              <button
                type="button"
                onClick={() => openSheet("Liquidar")}
                className={secondaryActionClassName()}
              >
                Ver las {c.sinLiquidarCount} entregas
              </button>
            ) : null}
            <Button
              type="button"
              className="h-11 min-h-11 shrink-0 px-3.5 text-sm font-semibold"
              onClick={() => openSheet("Liquidar")}
            >
              Liquidar {formatMoney(c.sinLiquidarMonto)}
            </Button>
          </div>
        </section>
      ) : null}

      {hasSinLiquidar && hasPorCobrar ? (
        <div className="my-3 border-t border-border/60" aria-hidden />
      ) : null}

      {hasPorCobrar ? (
        <section
          className={cn("space-y-2.5", !hasSinLiquidar && "mt-3")}
          aria-label="Liquidación pendiente de cobro"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">
                Liquidación pendiente de cobro
                {pendientesCobro.length > 1
                  ? ` · ${pendientesCobro.length}`
                  : ""}
              </p>
              {liqPrincipal ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Liquidada el {fmtShort(liqPrincipal.createdAt)}
                </p>
              ) : null}
            </div>
            <p className="shrink-0 text-base font-bold tabular-nums leading-snug text-emerald-600 dark:text-emerald-400">
              {formatMoney(c.porCobrar)}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openSheet("Cobrar")}
              className={secondaryActionClassName()}
            >
              {pendientesCobro.length > 1
                ? "Ver liquidaciones"
                : "Ver liquidación"}
            </button>
            <Button
              type="button"
              className="h-11 min-h-11 shrink-0 px-3.5 text-sm font-semibold"
              onClick={() => openSheet("Cobrar")}
            >
              Registrar cobro
            </Button>
          </div>
        </section>
      ) : null}

      {!hasSinLiquidar && !hasPorCobrar ? (
        <p className="mt-3 text-sm text-muted-foreground">Sin saldo</p>
      ) : null}

      <ClienteLiquidarSheet
        clienteId={c.clienteId}
        clienteNombre={c.clienteNombre}
        liquidaciones={c.liquidaciones}
        porCobrar={c.porCobrar}
        sinLiquidarCount={c.sinLiquidarCount}
        sinLiquidarMonto={c.sinLiquidarMonto}
        open={open}
        onOpenChange={setOpen}
        hideTrigger
        dialogTitle={sheetTitle}
      />
    </li>
  );
}
