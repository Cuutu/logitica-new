import Link from "next/link";
import { Store, ChevronRight } from "lucide-react";
import type { TiendaPendienteAprobacion } from "@/lib/portal-invitacion";

export function InicioTiendasPendientesBanner({
  tiendas,
}: {
  tiendas: TiendaPendienteAprobacion[];
}) {
  if (tiendas.length === 0) return null;

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Store className="size-3.5" />
        Tiendas por aceptar
      </h2>

      <div className="surface-card overflow-hidden border-amber-200/60 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-950/20">
        <div className="flex items-start gap-3 border-b border-amber-200/50 px-4 py-3.5 dark:border-amber-900/30">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Store className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              Tenés{" "}
              <span className="tabular-nums text-amber-700 dark:text-amber-300">
                {tiendas.length}
              </span>{" "}
              tienda{tiendas.length === 1 ? "" : "s"} por aceptar
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Se registraron con link de invitación · revisá y aprobá el acceso
            </p>
          </div>
        </div>

        <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain">
          {tiendas.map((t) => (
            <li key={t.userId}>
              <Link
                href={`/admin/clientes?pendientes=1#tienda-${t.clienteId}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-amber-500/10"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {t.clienteNombre}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {t.userNombre} · {t.userEmail}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
