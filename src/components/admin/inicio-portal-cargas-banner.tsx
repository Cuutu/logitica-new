import Link from "next/link";
import { Store, ChevronRight } from "lucide-react";
import type { PortalCargaHoy } from "@/lib/admin-portal-cargas-hoy";

export function InicioPortalCargasBanner({
  cargas,
}: {
  cargas: PortalCargaHoy[];
}) {
  if (cargas.length === 0) return null;

  const total = cargas.reduce((a, c) => a + c.count, 0);
  const tiendas = cargas.length;

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Store className="size-3.5" />
        Cargas del portal hoy
      </h2>

      <div className="surface-card overflow-hidden border-primary/20 bg-primary/5">
        <div className="flex items-start gap-3 border-b border-primary/15 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Store className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">
              Hoy{" "}
              <span className="tabular-nums">{tiendas}</span> tienda
              {tiendas === 1 ? "" : "s"} cargaron{" "}
              <span className="tabular-nums text-primary">{total}</span> envío
              {total === 1 ? "" : "s"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Portal cliente · revisá y asigná a ruta (evitá doble carga)
            </p>
          </div>
        </div>

        <ul className="max-h-64 divide-y overflow-y-auto overscroll-contain">
          {cargas.map((c) => (
            <li key={c.clienteId}>
              <Link
                href={`/admin/envios?clienteId=${c.clienteId}&estado=PENDIENTE`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-primary/10"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {c.clienteNombre}
                </span>
                <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                  {c.count}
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
