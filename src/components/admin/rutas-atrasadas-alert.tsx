import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { RutaAtrasada } from "@/lib/rutas/atrasadas";
import { ResolverRutaAtrasadaButton } from "@/components/rutas/resolver-ruta-atrasada-button";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(d);
}

export function RutasAtrasadasAlert({
  rutas,
  compact = false,
}: {
  rutas: RutaAtrasada[];
  compact?: boolean;
}) {
  if (rutas.length === 0) return null;

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-600" />
          <h2 className="font-semibold text-amber-900 dark:text-amber-100">
            {rutas.length} ruta{rutas.length !== 1 ? "s" : ""} atrasada
            {rutas.length !== 1 ? "s" : ""}
          </h2>
        </div>
        <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
          Las paradas pendientes pasan a la ruta de hoy; la ruta vieja se cierra.
        </p>
      </div>
      <ul className={compact ? "space-y-1.5" : "space-y-2"}>
        {rutas.map((r) => (
          <li key={r.id}>
            <div className="flex items-stretch gap-2 rounded-lg border border-amber-200/60 bg-background/60 transition-colors hover:bg-background">
              <Link
                href={`/admin/rutas/${r.id}`}
                className="min-w-0 flex-1 px-3 py-2 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-medium">{r.choferNombre}</span>
                    <span className="text-muted-foreground"> · {fmtDate(r.fecha)}</span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {r.paradasPendientes} pend. de {r.paradasTotal}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.motivo}</p>
              </Link>
              <div className="flex items-center pr-2">
                <ResolverRutaAtrasadaButton
                  rutaId={r.id}
                  paradasPendientes={r.paradasPendientes}
                  compact
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!compact && (
        <Link
          href="/admin/rutas"
          className="mt-3 inline-block text-sm font-medium text-amber-800 underline dark:text-amber-200"
        >
          Ver todas las rutas
        </Link>
      )}
    </section>
  );
}
