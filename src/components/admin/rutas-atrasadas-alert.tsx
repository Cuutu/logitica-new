import Link from "next/link";
import { AlertTriangle, ChevronRight, Route } from "lucide-react";
import type { RutaAtrasada } from "@/lib/rutas/atrasadas";
import { ResolverRutaAtrasadaButton } from "@/components/rutas/resolver-ruta-atrasada-button";
import { formatDateAr } from "@/lib/timezone-ar";

function fmtRutaDate(d: Date) {
  return formatDateAr(d, {
    day: "numeric",
    month: "short",
    year: undefined,
  })
    .replace(/\./g, "")
    .replace(/\s*de\s*/gi, " ")
    .trim();
}

export function RutasAtrasadasAlert({
  rutas,
  compact = false,
  showBrowseLink = true,
}: {
  rutas: RutaAtrasada[];
  compact?: boolean;
  /** Link inferior (inicio/dashboard). En /admin/rutas suele ocultarse. */
  showBrowseLink?: boolean;
}) {
  if (rutas.length === 0) return null;

  const title =
    rutas.length === 1
      ? "1 ruta atrasada"
      : `${rutas.length} rutas atrasadas`;

  return (
    <section className="surface-card rounded-2xl border border-amber-500/25 p-4">
      <div className="mb-3 flex items-start gap-2.5">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Mové las paradas pendientes a la ruta de hoy para cerrar las rutas
            anteriores.
          </p>
        </div>
      </div>

      <ul className={compact ? "space-y-1.5" : "space-y-2"}>
        {rutas.map((r) => (
          <li key={r.id}>
            <div className="flex flex-col gap-2 rounded-xl border border-border/50 bg-muted/15 p-3 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center sm:gap-3 sm:py-2.5 sm:pl-3 sm:pr-2">
              <Link
                href={`/admin/rutas/${r.id}`}
                className="flex min-w-0 flex-1 items-start gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
                  <Route className="size-3.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-foreground">
                    {r.choferNombre}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Ruta del {fmtRutaDate(r.fecha)}
                  </span>
                  <span className="mt-1 block text-xs font-medium tabular-nums text-amber-400/90">
                    {r.paradasPendientes} de {r.paradasTotal} pendiente
                    {r.paradasPendientes === 1 ? "" : "s"}
                  </span>
                  {r.motivo ? (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
                      {r.motivo}
                    </span>
                  ) : null}
                </span>
              </Link>
              <div className="shrink-0 sm:self-center">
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

      {!compact && showBrowseLink ? (
        <Link
          href="/admin/rutas"
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 bg-muted/20 px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Ver rutas anteriores
          <ChevronRight className="size-3.5 opacity-70" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}
