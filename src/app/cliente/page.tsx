import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import {
  getClientePaquetesHoy,
  searchClienteEnvios,
} from "@/lib/cliente-paquetes-hoy";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { InicioSearchBar } from "@/components/admin/inicio-search-bar";
import { ClienteInicioQuickActions } from "@/components/cliente/cliente-inicio-quick-actions";
import { ClientePaquetesHoy } from "@/components/cliente/cliente-paquetes-hoy";
import { ClienteKpiFlip } from "@/components/cliente/cliente-kpi-flip";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioNumeroBadge } from "@/components/cliente/envio-codigo-actions";
import { PageHeader } from "@/components/admin/page-header";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

async function getClienteKpiCounts(clienteId: string) {
  const today = todayRange();

  const [pendienteHoy, enCaminoHoy, entregadoHoy, entregadosTotal] =
    await Promise.all([
      // Sin chofer / sin ruta — coincide con “Sin asignar” de paquetes hoy.
      prisma.envio.count({
        where: {
          clienteId,
          rutaId: null,
          estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
        },
      }),
      // Ya en ruta de hoy (asignados o en calle) — aún no entregados/fallidos.
      prisma.envio.count({
        where: {
          clienteId,
          ruta: { fecha: today },
          estado: { in: ["PENDIENTE", "ASIGNADO", "EN_CAMINO", "REPROGRAMADO"] },
        },
      }),
      prisma.envio.count({
        where: {
          clienteId,
          estado: "ENTREGADO",
          updatedAt: today,
        },
      }),
      prisma.envio.count({
        where: { clienteId, estado: "ENTREGADO" },
      }),
    ]);

  return {
    hoy: {
      PENDIENTE: pendienteHoy,
      EN_CAMINO: enCaminoHoy,
      ENTREGADO: entregadoHoy,
    } satisfies Partial<Record<EstadoEnvio, number>>,
    entregadosTotal,
  };
}

export default async function ClienteDashboardPage({ searchParams }: PageProps) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;
  const { q: rawQ } = await searchParams;
  const q = rawQ?.trim() ?? "";

  const [cliente, kpi, paquetesHoy, searchHits] = await Promise.all([
    prisma.cliente.findUnique({
      where: { id: clienteId },
      select: { nombre: true },
    }),
    getClienteKpiCounts(clienteId),
    getClientePaquetesHoy(clienteId),
    q.length >= 2
      ? searchClienteEnvios(clienteId, q)
      : Promise.resolve([]),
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
