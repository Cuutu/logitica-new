import Link from "next/link";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

type KpiCardsProps = {
  counts: Record<EstadoEnvio, number> | Partial<Record<EstadoEnvio, number>>;
  activeEstado?: EstadoEnvio;
  estados?: EstadoEnvio[];
  /** Prefijo de ruta para filtrar por estado (default admin) */
  basePath?: string;
};

const KPI_ESTADOS: EstadoEnvio[] = [
  "PENDIENTE",
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
];

export function KpiCards({
  counts,
  activeEstado,
  estados = KPI_ESTADOS,
  basePath = "/admin/envios",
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
        const href = `${basePath}?estado=${estado}`;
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
                {ESTADO_ENVIO_LABELS[estado]}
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
