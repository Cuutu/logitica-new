"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { transitionLiquidacionPlatformAction } from "@/app/superadmin/liquidaciones/actions";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/liquidaciones/format";
import { formatDateAr, formatDateTimeAr } from "@/lib/timezone-ar";
import { cn } from "@/lib/utils";
import type { PlatformEstado } from "@/lib/superadmin/platform-billing";

const ESTADO_LABEL: Record<string, string> = {
  BORRADOR: "Borrador",
  EMITIDA: "Emitida",
  PAGADA: "Pagada",
  ANULADA: "Anulada",
};

export function LiquidacionDetailView({
  liquidacion,
}: {
  liquidacion: {
    id: string;
    estado: string;
    periodoDesde: string;
    periodoHasta: string;
    cantidadEnvios: number;
    precioUnitario: number;
    importeTotal: number;
    emitidaAt: string | null;
    pagadaAt: string | null;
    anuladaAt: string | null;
    createdAt: string;
    logistica: { id: string; nombre: string; slug: string };
    items: {
      id: string;
      envioId: string;
      codigo: string;
      destinatario: string;
      entregadoAt: string;
      importe: number;
    }[];
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function doTransition(to: PlatformEstado, msg: string) {
    if (!window.confirm(msg)) return;
    startTransition(async () => {
      const res = await transitionLiquidacionPlatformAction({
        id: liquidacion.id,
        to,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Estado actualizado");
      router.refresh();
    });
  }

  return (
    <div className={cn("space-y-6", pending && "opacity-90")}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/superadmin/liquidaciones"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Liquidaciones
        </Link>
        <span
          className={cn(
            "inline-flex rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
            liquidacion.estado === "PAGADA" &&
              "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
            liquidacion.estado === "EMITIDA" &&
              "bg-amber-50 text-amber-800 ring-amber-600/20",
            liquidacion.estado === "ANULADA" &&
              "bg-red-50 text-red-700 ring-red-600/15",
            liquidacion.estado === "BORRADOR" &&
              "bg-muted text-muted-foreground ring-border",
          )}
        >
          {ESTADO_LABEL[liquidacion.estado] ?? liquidacion.estado}
        </span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {liquidacion.logistica.nombre}
          </h1>
          <p className="text-sm text-muted-foreground">
            {liquidacion.logistica.slug} ·{" "}
            <span className="font-mono text-xs">{liquidacion.id}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            render={
              <a
                href={`/superadmin/liquidaciones/${liquidacion.id}/csv`}
                download
              />
            }
          >
            Exportar CSV
          </Button>
          {liquidacion.estado === "BORRADOR" ? (
            <Button
              type="button"
              onClick={() =>
                doTransition("EMITIDA", "¿Emitir esta liquidación?")
              }
            >
              Emitir
            </Button>
          ) : null}
          {liquidacion.estado === "EMITIDA" ? (
            <Button
              type="button"
              onClick={() =>
                doTransition("PAGADA", "¿Marcar como pagada?")
              }
            >
              Marcar pagada
            </Button>
          ) : null}
          {liquidacion.estado === "BORRADOR" ||
          liquidacion.estado === "EMITIDA" ? (
            <Button
              type="button"
              variant="destructive"
              onClick={() =>
                doTransition(
                  "ANULADA",
                  "¿Anular? Los pedidos vuelven a quedar disponibles.",
                )
              }
            >
              Anular
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Meta
          label="Período"
          value={`${formatDateAr(new Date(liquidacion.periodoDesde))} – ${formatDateAr(new Date(liquidacion.periodoHasta))}`}
        />
        <Meta label="Pedidos" value={String(liquidacion.cantidadEnvios)} />
        <Meta
          label="Precio unitario"
          value={formatMoney(liquidacion.precioUnitario)}
        />
        <Meta
          label="Importe total"
          value={formatMoney(liquidacion.importeTotal)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <Meta
          label="Creada"
          value={formatDateTimeAr(new Date(liquidacion.createdAt))}
        />
        <Meta
          label="Emitida"
          value={
            liquidacion.emitidaAt
              ? formatDateTimeAr(new Date(liquidacion.emitidaAt))
              : "—"
          }
        />
        <Meta
          label="Pagada"
          value={
            liquidacion.pagadaAt
              ? formatDateTimeAr(new Date(liquidacion.pagadaAt))
              : "—"
          }
        />
        <Meta
          label="Anulada"
          value={
            liquidacion.anuladaAt
              ? formatDateTimeAr(new Date(liquidacion.anuladaAt))
              : "—"
          }
        />
      </div>

      <div className="sa-surface overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Pedidos incluidos</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Código</th>
                <th className="px-4 py-2 font-medium">Destinatario</th>
                <th className="px-4 py-2 font-medium">Entrega</th>
                <th className="px-4 py-2 text-right font-medium">Importe</th>
              </tr>
            </thead>
            <tbody>
              {liquidacion.items.map((it) => (
                <tr key={it.id} className="border-t">
                  <td className="px-4 py-2 font-mono text-xs">{it.codigo}</td>
                  <td className="px-4 py-2">{it.destinatario}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {formatDateTimeAr(new Date(it.entregadoAt))}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatMoney(it.importe)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        <Link
          href={`/superadmin/logisticas/${liquidacion.logistica.id}`}
          className="underline"
        >
          Ver logística
        </Link>
        {" · "}
        <Link
          href={`/superadmin/liquidaciones?q=${encodeURIComponent(liquidacion.logistica.nombre)}`}
          className="underline"
        >
          Otras liquidaciones
        </Link>
      </p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="sa-surface px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}
