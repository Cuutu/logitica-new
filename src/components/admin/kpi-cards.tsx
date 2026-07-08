import Link from "next/link";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

type KpiCardsProps = {
  counts: Record<EstadoEnvio, number>;
  activeEstado?: EstadoEnvio;
};

const KPI_ESTADOS: EstadoEnvio[] = [
  "PENDIENTE",
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
];

export function KpiCards({ counts, activeEstado }: KpiCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {KPI_ESTADOS.map((estado) => {
        const style = ESTADO_ENVIO_STYLE[estado];
        const href = `/admin/envios?estado=${estado}`;
        const active = activeEstado === estado;

        return (
          <Link
            key={estado}
            href={href}
            className={cn(
              "surface-card group p-4 transition-all hover:shadow-md",
              active && "ring-2 ring-primary/40",
            )}
          >
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  "text-xs font-medium uppercase tracking-wide",
                  style.text,
                )}
              >
                {ESTADO_ENVIO_LABELS[estado]}
              </span>
              <span className={cn("size-2 rounded-full", style.dot)} />
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">
              {counts[estado] ?? 0}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
