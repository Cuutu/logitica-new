import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, Package } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import {
  getClientePaquetesHoy,
  searchClienteEnvios,
} from "@/lib/cliente-paquetes-hoy";
import {
  buildClienteEnviosWhere,
  CLIENTE_VISTAS,
} from "@/lib/cliente-envios-filtros";
import { AR_TZ, dateKeyAr } from "@/lib/timezone-ar";
import {
  countPedidosPendientesRevision,
  textoPedidosEsperando,
} from "@/lib/cliente-pedidos-pendientes";
import { buttonVariants } from "@/components/ui/button";
import { InicioSearchBar } from "@/components/admin/inicio-search-bar";
import { ClienteInicioQuickActions } from "@/components/cliente/cliente-inicio-quick-actions";
import { ClientePaquetesHoy } from "@/components/cliente/cliente-paquetes-hoy";
import { ClienteKpiFlip } from "@/components/cliente/cliente-kpi-flip";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioNumeroBadge } from "@/components/cliente/envio-codigo-actions";
import { PageHeader } from "@/components/admin/page-header";
import { cn } from "@/lib/utils";

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

/**
 * Tarjetas del día: cada una cuenta con el mismo `where` que usa
 * /cliente/envios al tocarla (ver cliente-envios-filtros.ts).
 */
async function getClienteKpiCounts(clienteId: string) {
  const fecha = dateKeyAr();

  const [porVista, entregadosTotal] = await Promise.all([
    Promise.all(
      CLIENTE_VISTAS.map(async (vista) => ({
        vista,
        count: await prisma.envio.count({
          where: buildClienteEnviosWhere(clienteId, { vista, fecha }),
        }),
      })),
    ),
    prisma.envio.count({
      where: buildClienteEnviosWhere(clienteId, { estado: "ENTREGADO", fecha }),
    }),
  ]);

  return { fecha, hoy: porVista, entregadosTotal };
}

export default async function ClienteDashboardPage({ searchParams }: PageProps) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;
  const { q: rawQ } = await searchParams;
  const q = rawQ?.trim() ?? "";

  const [cliente, kpi, paquetesHoy, searchHits, pedidosPendientes] =
    await Promise.all([
      prisma.cliente.findUnique({
        where: { id: clienteId },
        select: { nombre: true },
      }),
      getClienteKpiCounts(clienteId),
      getClientePaquetesHoy(clienteId),
      q.length >= 2
        ? searchClienteEnvios(clienteId, q)
        : Promise.resolve([]),
      countPedidosPendientesRevision(clienteId),
    ]);

  const hasQuery = q.length >= 2;
  const emptySearch = hasQuery && searchHits.length === 0;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        title="Inicio"
        description={cliente?.nombre ?? "Tus envíos"}
      />

      <div className="space-y-4">
        {pedidosPendientes > 0 ? (
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 border-primary/30 bg-primary/5 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Inbox className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-semibold leading-tight">
                  {textoPedidosEsperando(pedidosPendientes)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Revisalos y mandalos a la logística para que salgan.
                </p>
              </div>
            </div>
            <Link
              href="/cliente/integraciones"
              className={cn(buttonVariants({ size: "sm" }), "min-h-10")}
            >
              Revisar
            </Link>
          </div>
        ) : null}
        <ClienteInicioQuickActions />
        <Suspense
          fallback={
            <div className="h-12 animate-pulse rounded-2xl bg-muted/60 sm:h-14" />
          }
        >
          <InicioSearchBar
            defaultQ={q}
            basePath="/cliente"
            placeholder="Destinatario, teléfono, código…"
          />
        </Suspense>
        <ClienteKpiFlip
          hoy={kpi.hoy}
          fecha={kpi.fecha}
          entregadosTotal={kpi.entregadosTotal}
          basePath="/cliente/envios"
        />
      </div>

      {!hasQuery ? (
        <ClientePaquetesHoy
          choferes={paquetesHoy.choferes}
          sinAsignar={paquetesHoy.sinAsignar}
        />
      ) : null}

      {emptySearch ? (
        <div className="rounded-2xl border bg-card px-6 py-10 text-center">
          <p className="font-medium">Sin resultados para “{q}”</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Probá con menos letras, otro teléfono o el código del envío.
          </p>
        </div>
      ) : null}

      {searchHits.length > 0 ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Package className="size-3.5" />
            Pedidos ({searchHits.length}
            {searchHits.length >= 40 ? "+" : ""})
          </h2>
          <ul className="surface-card divide-y overflow-hidden">
            {searchHits.map((e, i) => (
              <li key={e.id}>
                <Link
                  href={`/cliente/envios/${e.id}`}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/40",
                    i % 2 === 1 && "bg-muted/10",
                  )}
                >
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <EnvioNumeroBadge codigo={e.codigo} stopPropagation />
                      <EstadoBadge estado={e.estado} />
                      <span className="text-xs text-muted-foreground">
                        {formatDate(e.createdAt)}
                      </span>
                    </span>
                    <span className="block truncate font-medium">
                      {e.destinatario}
                      {e.telefono ? (
                        <span className="ml-2 font-normal text-muted-foreground">
                          {e.telefono}
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {e.choferNombre ? `Chofer ${e.choferNombre} · ` : ""}
                      {e.direccion}
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
