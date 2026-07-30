import Link from "next/link";
import { Store, ChevronRight } from "lucide-react";
import type { PortalCargaHoy } from "@/lib/admin-portal-cargas-hoy";

function ClienteAvatar({
  nombre,
  logoUrl,
}: {
  nombre: string;
  logoUrl: string | null;
}) {
  if (logoUrl) {
    return (
      <span className="flex size-11 shrink-0 overflow-hidden rounded-xl bg-primary/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt=""
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
      <Store className="size-5" aria-hidden />
      <span className="sr-only">{nombre}</span>
    </span>
  );
}

export function InicioPortalCargasBanner({
  cargas,
}: {
  cargas: PortalCargaHoy[];
}) {
  if (cargas.length === 0) return null;

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Store className="size-3.5" />
        Cargas del portal hoy
      </h2>

      <ul className="space-y-2">
        {cargas.map((c) => (
          <li key={c.clienteId}>
            <Link
              href={`/admin/envios?clienteId=${c.clienteId}&estado=PENDIENTE`}
              className="surface-card flex items-center gap-3 border-primary/20 bg-primary/5 px-4 py-4 transition-colors hover:bg-primary/10"
            >
              <ClienteAvatar nombre={c.clienteNombre} logoUrl={c.logoUrl} />
              <p className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight sm:text-2xl">
                {c.clienteNombre}
              </p>
              <div className="shrink-0 text-right leading-tight">
                {c.pendientes > 0 ? (
                  <p className="text-sm font-semibold tabular-nums text-primary">
                    {c.pendientes}{" "}
                    <span className="font-medium text-primary/80">
                      por asignar
                    </span>
                  </p>
                ) : null}
                <p
                  className={
                    c.pendientes > 0
                      ? "mt-0.5 text-sm text-muted-foreground"
                      : "text-sm text-muted-foreground"
                  }
                >
                  <span className="font-semibold tabular-nums text-foreground">
                    {c.cargados}
                  </span>{" "}
                  cargados
                </p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
