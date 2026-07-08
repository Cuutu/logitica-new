import Link from "next/link";
import { Radio, ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  rutasActivas: number;
  enCurso: number;
  pendientes: number;
  tasaEntregaHoy: number | null;
};

export function DashboardLiveBanner({
  rutasActivas,
  enCurso,
  pendientes,
  tasaEntregaHoy,
}: Props) {
  const hayActividad = rutasActivas > 0 || enCurso > 0;

  return (
    <section className="relative overflow-hidden rounded-xl border border-primary/15 bg-gradient-to-br from-primary/[0.08] via-background to-background p-5 sm:p-6">
      <div
        className="pointer-events-none absolute -right-8 -top-8 size-40 rounded-full bg-primary/5 blur-2xl"
        aria-hidden
      />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {hayActividad ? (
              <span className="relative flex size-2.5" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-30" />
                <span className="relative size-2.5 rounded-full bg-primary" />
              </span>
            ) : (
              <Radio className="size-4 text-muted-foreground" aria-hidden />
            )}
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Operaciones hoy
            </span>
          </div>

          <h2 className="text-lg font-semibold leading-snug sm:text-xl">
            {hayActividad
              ? `${rutasActivas} ruta${rutasActivas !== 1 ? "s" : ""} activa${rutasActivas !== 1 ? "s" : ""} · ${enCurso} en calle`
              : "Sin rutas en curso ahora"}
          </h2>

          <p className="text-sm text-muted-foreground">
            {pendientes} pendiente{pendientes !== 1 ? "s" : ""} por asignar
            {tasaEntregaHoy != null && (
              <>
                {" "}
                · Tasa entrega hoy{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {tasaEntregaHoy}%
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/en-vivo"
            className={cn(buttonVariants(), "min-h-11 shadow-sm shadow-primary/20")}
          >
            <Radio className="mr-2 size-4" />
            Centro en vivo
          </Link>
          <Link
            href="/admin/mapa"
            className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
          >
            Mapa
            <ArrowRight className="ml-1 size-4 opacity-60" />
          </Link>
        </div>
      </div>
    </section>
  );
}
