"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ClienteLiquidarSheet } from "@/components/clientes/cliente-liquidar-sheet";
import { formatMoney } from "@/lib/liquidaciones/format";
import type { ClienteLiquidacionResumen } from "@/lib/liquidaciones/cliente-saldo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function fmtShort(d: Date | string) {
  const date = typeof d === "string" ? new Date(`${d}T12:00:00`) : d;
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function ClientesLiquidacionList({
  clientes,
}: {
  clientes: ClienteLiquidacionResumen[];
}) {
  const [soloConSaldo, setSoloConSaldo] = useState(true);

  const filtered = useMemo(() => {
    if (!soloConSaldo) return clientes;
    return clientes.filter(
      (c) => c.sinLiquidarMonto > 0 || c.porCobrar > 0,
    );
  }, [clientes, soloConSaldo]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {filtered.length} tienda{filtered.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-2">
          <Checkbox
            id="solo-saldo"
            checked={soloConSaldo}
            onCheckedChange={(v) => setSoloConSaldo(v === true)}
          />
          <Label htmlFor="solo-saldo" className="text-sm font-normal">
            Solo con saldo
          </Label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card px-4 py-10 text-center text-sm text-muted-foreground">
          {soloConSaldo
            ? "No hay tiendas con envíos sin liquidar ni facturas pendientes."
            : "No hay clientes cargados."}
        </div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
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

function ClienteLiquidacionCard({
  cliente: c,
}: {
  cliente: ClienteLiquidacionResumen;
}) {
  return (
    <li className="surface-card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-semibold">{c.clienteNombre}</h3>
            {c.borradorId ? (
              <Badge variant="secondary" className="text-[10px]">
                Borrador
              </Badge>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-3 text-sm">
            {c.sinLiquidarCount > 0 ? (
              <span className="text-amber-700 dark:text-amber-300">
                {c.sinLiquidarCount} sin liquidar ·{" "}
                {formatMoney(c.sinLiquidarMonto)}
              </span>
            ) : null}
            {c.porCobrar > 0 ? (
              <span className="text-emerald-600 dark:text-emerald-400">
                Por cobrar {formatMoney(c.porCobrar)}
              </span>
            ) : null}
          </div>
        </div>
        <ClienteLiquidarSheet
          clienteId={c.clienteId}
          clienteNombre={c.clienteNombre}
          liquidaciones={c.liquidaciones}
          porCobrar={c.porCobrar}
          sinLiquidarCount={c.sinLiquidarCount}
          sinLiquidarMonto={c.sinLiquidarMonto}
        />
      </div>

      {c.ultimosEnvios.length > 0 ? (
        <ul className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
          {c.ultimosEnvios.slice(0, 3).map((e) => (
            <li key={e.id} className="truncate">
              {e.destinatario} · {e.zonaNombre} · {fmtShort(e.fecha)} ·{" "}
              {formatMoney(e.monto)}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
