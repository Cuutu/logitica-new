import Link from "next/link";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { kpiEstadoHref } from "@/app/admin/envios/filtros";

type KpiCardsProps = {
  counts: Record<EstadoEnvio, number> | Partial<Record<EstadoEnvio, number>>;
  activeEstado?: EstadoEnvio;
  estados?: EstadoEnvio[];
};

const KPI_ESTADOS: EstadoEnvio[] = [
  "PENDIENTE",
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
];

/**
 * Cada KPI linkea al listado con el MISMO criterio que su número:
 * Entregado cuenta solo hoy (por último cambio) → abre Envíos filtrado por hoy;
 * el resto son stock (todos los de ese estado) → solo filtra por estado.
 */
function kpiLabel(estado: EstadoEnvio) {
  return estado === "ENTREGADO"
    ? `${ESTADO_ENVIO_LABELS[estado]} hoy`
    : ESTADO_ENVIO_LABELS[estado];
}

export function KpiCards({
  counts,
  activeEstado,
  estados = KPI_ESTADOS,
}: KpiCardsProps) {
  return (
    <div
      className={cn(
        "grid gap-3",
        estados.length === 3 ? "grid-cols-3" : "grid-cols-2 lg:grid-cols-4",
      )}
    >
      {estados.map((estado) => {
        const style = ESTADO_ENVIO_STYLE[estado];
        const href = kpiEstadoHref(estado);
        const active = activeEstado === estado;

        return (
          <Link
            key={estado}
            href={href}
            className={cn(
              "surface-card group min-w-0 p-2.5 transition-all hover:shadow-md sm:p-4",
              active && "ring-2 ring-primary/40",
            )}
          >
            <div className="flex items-start justify-between gap-1">
              <span
                className={cn(
                  "truncate text-[9px] font-medium uppercase tracking-wide sm:text-xs",
                  style.text,
                )}
              >
                {kpiLabel(estado)}
              </span>
              <span
                className={cn(
                  "mt-0.5 size-1.5 shrink-0 rounded-full sm:size-2",
                  style.dot,
                )}
              />
            </div>
            <p className="mt-1.5 text-xl font-bold tabular-nums tracking-tight sm:mt-2 sm:text-3xl">
              {counts[estado] ?? 0}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
