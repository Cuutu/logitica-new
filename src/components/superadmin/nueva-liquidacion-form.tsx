"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createLiquidacionPlatformAction,
  previewLiquidacionPlatformAction,
} from "@/app/superadmin/liquidaciones/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/liquidaciones/format";
import { formatDateTimeAr } from "@/lib/timezone-ar";
import { SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import { cn } from "@/lib/utils";

type LogisticaOption = { id: string; nombre: string; slug: string };

type Preview = {
  logistica: LogisticaOption;
  periodoDesdeKey: string;
  periodoHastaKey: string;
  cantidadEnvios: number;
  precioUnitarioNumber: number;
  importeTotalNumber: number;
  items: {
    envioId: string;
    codigo: string;
    destinatario: string;
    entregadoAt: string;
  }[];
};

export function NuevaLiquidacionForm({
  logisticas,
  defaultLogisticaId,
}: {
  logisticas: LogisticaOption[];
  defaultLogisticaId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [logisticaId, setLogisticaId] = useState(
    defaultLogisticaId ?? logisticas[0]?.id ?? "",
  );
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);

  function runPreview() {
    if (!logisticaId || !desde || !hasta) {
      toast.error("Completá logística y fechas");
      return;
    }
    startTransition(async () => {
      const res = await previewLiquidacionPlatformAction({
        logisticaId,
        periodoDesdeKey: desde,
        periodoHastaKey: hasta,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        setPreview(null);
        return;
      }
      setPreview(res as Preview);
    });
  }

  function confirmCreate() {
    if (!preview) return;
    if (preview.cantidadEnvios === 0) {
      toast.error("No se puede crear una liquidación vacía");
      return;
    }
    if (
      !window.confirm(
        `¿Crear borrador con ${preview.cantidadEnvios} pedidos por ${formatMoney(preview.importeTotalNumber)}?`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      // Solo IDs y fechas — totales se recalculan en servidor
      const res = await createLiquidacionPlatformAction({
        logisticaId: preview.logistica.id,
        periodoDesdeKey: preview.periodoDesdeKey,
        periodoHastaKey: preview.periodoHastaKey,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      if ("id" in res) {
        toast.success("Liquidación creada en borrador");
        router.push(`/superadmin/liquidaciones/${res.id}`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/superadmin/liquidaciones"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Liquidaciones
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nueva liquidación
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ${formatMoney(preview?.precioUnitarioNumber ?? 0)} por pedido con
          primer evento ENTREGADO (precio de esta logística).
        </p>
      </div>

      <div className="space-y-4 sa-surface p-4 md:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-1">
            <Label htmlFor="logistica">Logística</Label>
            <select
              id="logistica"
              value={logisticaId}
              onChange={(e) => {
                setLogisticaId(e.target.value);
                setPreview(null);
              }}
              className={cn(SA_FIELD_CLASS, "w-full")}
            >
              {logisticas.length === 0 ? (
                <option value="">Sin logísticas</option>
              ) : (
                logisticas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre} ({l.slug})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="desde">Desde</Label>
            <Input
              id="desde"
              type="date"
              value={desde}
              onChange={(e) => {
                setDesde(e.target.value);
                setPreview(null);
              }}
              className={cn(SA_FIELD_CLASS, "w-full")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hasta">Hasta</Label>
            <Input
              id="hasta"
              type="date"
              value={hasta}
              onChange={(e) => {
                setHasta(e.target.value);
                setPreview(null);
              }}
              className={cn(SA_FIELD_CLASS, "w-full")}
            />
          </div>
        </div>
        <Button type="button" onClick={runPreview} disabled={pending}>
          Vista previa
        </Button>
      </div>

      {preview ? (
        <div className="space-y-4 sa-surface p-4 md:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">Pedidos elegibles</p>
              <p className="text-xl font-semibold tabular-nums">
                {preview.cantidadEnvios}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Precio unitario</p>
              <p className="text-xl font-semibold tabular-nums">
                {formatMoney(preview.precioUnitarioNumber)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Importe total</p>
              <p className="text-xl font-semibold tabular-nums">
                {formatMoney(preview.importeTotalNumber)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Período</p>
              <p className="text-sm font-medium">
                {preview.periodoDesdeKey} → {preview.periodoHastaKey}
              </p>
            </div>
          </div>

          {preview.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay pedidos elegibles en ese rango.
            </p>
          ) : (
            <div className="max-h-80 overflow-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Código</th>
                    <th className="px-3 py-2 font-medium">Destinatario</th>
                    <th className="px-3 py-2 font-medium">Entregado</th>
                    <th className="px-3 py-2 text-right font-medium">Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.items.map((it) => (
                    <tr key={it.envioId} className="border-t">
                      <td className="px-3 py-2 font-mono text-xs">{it.codigo}</td>
                      <td className="px-3 py-2">{it.destinatario}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {formatDateTimeAr(new Date(it.entregadoAt))}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(preview.precioUnitarioNumber)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Button
            type="button"
            onClick={confirmCreate}
            disabled={pending || preview.cantidadEnvios === 0}
          >
            Crear borrador
          </Button>
        </div>
      ) : null}
    </div>
  );
}
