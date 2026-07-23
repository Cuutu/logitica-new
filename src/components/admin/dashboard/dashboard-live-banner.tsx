import Link from "next/link";
import { Map, PackagePlus } from "lucide-react";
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
    <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.12] via-primary/[0.04] to-background p-5 sm:p-6">
      <div
        className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent"
        aria-hidden
      />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {hayActividad ? (
              <span className="relative flex size-2.5" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-35" />
                <span className="relative size-2.5 rounded-full bg-primary" />
              </span>
            ) : (
              <Map className="size-4 text-muted-foreground" aria-hidden />
            )}
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Operaciones hoy
            </span>
          </div>

          <h2 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
            {hayActividad
              ? `${rutasActivas} ruta${rutasActivas !== 1 ? "s" : ""} activa${rutasActivas !== 1 ? "s" : ""} · ${enCurso} en calle`
              : "Sin rutas en curso ahora"}
          </h2>

          <p className="text-sm text-muted-foreground">
            {pendientes} pendiente{pendientes !== 1 ? "s" : ""} por asignar
            {tasaEntregaHoy != null ? (
              <>
                {" "}
                · Tasa entrega hoy{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {tasaEntregaHoy}%
                </span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/rutas?mapa=1"
            className={cn(
              buttonVariants(),
              "min-h-11 rounded-xl shadow-sm shadow-primary/20",
            )}
          >
            <Map className="mr-2 size-4" />
            Ver mapa
          </Link>
          <Link
            href="/admin/envios"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "min-h-11 rounded-xl",
            )}
          >
            <PackagePlus className="mr-2 size-4 opacity-70" />
            Cargar pedidos
          </Link>
        </div>
      </div>
    </section>
  );
}
