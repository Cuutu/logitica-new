import { Suspense } from "react";
import Link from "next/link";
import { Building2, ChevronRight, Package, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import { globalAdminSearch } from "@/lib/admin-global-search";
import { getChoferesDia } from "@/lib/admin-choferes-dia";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import { sinRutasFuturas } from "@/lib/asignacion/dia-plan";
import { InicioSearchBar } from "@/components/admin/inicio-search-bar";
import { InicioQuickActions } from "@/components/admin/inicio-quick-actions";
import { InicioChoferesDia } from "@/components/admin/inicio-choferes-dia";
import { InicioReprogramables } from "@/components/admin/inicio-reprogramables";
import { InicioPortalCargasBanner } from "@/components/admin/inicio-portal-cargas-banner";
import { InicioTiendasPendientesBanner } from "@/components/admin/inicio-tiendas-pendientes-banner";
import { RutasAtrasadasAlert } from "@/components/admin/rutas-atrasadas-alert";
import { KpiCards } from "@/components/admin/kpi-cards";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { PageHeader } from "@/components/admin/page-header";
import { InicioOnboardingChecklist } from "@/components/admin/inicio-onboarding-checklist";
import { getAdminOnboardingChecklist } from "@/lib/onboarding/checklist";
import { getPortalCargasHoy } from "@/lib/admin-portal-cargas-hoy";
import { getTiendasPendientesAprobacion } from "@/lib/portal-invitacion";
import { todayRange } from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { formatDateTimeAr } from "@/lib/timezone-ar";

const INICIO_KPI: EstadoEnvio[] = ["PENDIENTE", "EN_CAMINO", "ENTREGADO"];
const INICIO_KPI_STOCK: EstadoEnvio[] = ["PENDIENTE", "EN_CAMINO"];

type PageProps = {
  searchParams: Promise<{ q?: string; aviso?: string }>;
};

function formatDate(date: Date) {
  return formatDateTimeAr(new Date(date));
}

async function getInicioCounts(logisticaId: string) {
  const scope = envioWhereLogistica(logisticaId);
  const [groups, entregadosHoy] = await Promise.all([
    prisma.envio.groupBy({
      by: ["estado"],
      where: {
        ...scope,
        estado: { in: INICIO_KPI_STOCK },
      },
      _count: { _all: true },
    }),
    prisma.envio.count({
      where: {
        ...scope,
        estado: "ENTREGADO",
        updatedAt: todayRange(),
      },
    }),
  ]);

  const counts: Partial<Record<EstadoEnvio, number>> = {
    PENDIENTE: 0,
    EN_CAMINO: 0,
    ENTREGADO: entregadosHoy,
  };

  for (const g of groups) {
    counts[g.estado] = g._count._all;
  }
  return counts;
}

export default async function AdminInicioPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { q: rawQ, aviso } = await searchParams;
  const q = rawQ?.trim() ?? "";

  const [
    clientes,
    results,
    counts,
    choferesHoy,
    zonas,
    reprogramables,
    choferesActivos,
    portalCargas,
    rutasAtrasadas,
    tiendasPendientes,
    onboardingChecklist,
  ] = await Promise.all([
    prisma.cliente.findMany({
      where: clienteWhereLogistica(logisticaId),
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    q.length >= 2
      ? globalAdminSearch(logisticaId, q)
      : Promise.resolve({ q, envios: [], clientes: [], choferes: [] }),
    getInicioCounts(logisticaId),
    getChoferesDia(logisticaId),
    prisma.zona.findMany({
      where: { logisticaId, activo: true },
      orderBy: { orden: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.envio.findMany({
      where: {
        ...envioWhereLogistica(logisticaId),
        estado: "FALLIDO",
      },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        direccion: true,
        telefono: true,
        notasEntrega: true,
        updatedAt: true,
        cliente: { select: { nombre: true } },
        ruta: {
          select: {
            choferId: true,
            chofer: { select: { user: { select: { nombre: true } } } },
          },
        },
      },
    }),
    prisma.chofer.findMany({
      where: { ...choferWhereLogistica(logisticaId), activo: true },
      orderBy: { user: { nombre: "asc" } },
      select: {
        id: true,
        user: { select: { nombre: true, rol: true } },
      },
    }),
    getPortalCargasHoy(logisticaId),
    // Una ruta de mañana nunca está "atrasada".
    getRutasAtrasadas(logisticaId, 10).then((r) => sinRutasFuturas(r)),
    getTiendasPendientesAprobacion(logisticaId),
    getAdminOnboardingChecklist(logisticaId),
  ]);

  const hasQuery = q.length >= 2;
  const empty =
    hasQuery &&
    results.envios.length === 0 &&
    results.clientes.length === 0 &&
    results.choferes.length === 0;

  const reprogramablesMapped = reprogramables.map((e) => ({
    id: e.id,
    codigo: e.codigo,
    destinatario: e.destinatario,
    direccion: e.direccion,
    telefono: e.telefono,
    notasEntrega: e.notasEntrega,
    updatedAt: e.updatedAt,
    clienteNombre: e.cliente.nombre,
    choferNombre: e.ruta?.chofer.user.nombre ?? null,
    choferId: e.ruta?.choferId ?? null,
  }));

  const { formatChoferOptionLabel } = await import("@/lib/chofer-label");
  const choferesOptions = choferesActivos.map((c) => ({
    id: c.id,
    nombre: formatChoferOptionLabel(c.user.nombre, c.user.rol),
  }));

  const nombreUsuario = session.user.nombre.split(" ")[0] ?? session.user.nombre;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        title={`Hola, ${nombreUsuario}`}
        description="Tu operación de hoy, en un solo lugar."
      />

      {aviso === "chofer_inactivo" ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          Tu perfil de chofer está desactivado.
        </div>
      ) : null}
      {aviso === "sin_perfil_chofer" ? (
        <div className="rounded-xl border border-border/70 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          No tenés perfil de chofer activo. Usá “Cambiar a modo chofer” para
          activarlo.
        </div>
      ) : null}

      {onboardingChecklist && !onboardingChecklist.completo ? (
        <InicioOnboardingChecklist
          porcentaje={onboardingChecklist.porcentaje}
          completo={onboardingChecklist.completo}
          pasos={onboardingChecklist.pasos}
          guiaActualHref={onboardingChecklist.guiaActualHref}
        />
      ) : null}

      {rutasAtrasadas.length > 0 && (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} />
      )}

      <div className="space-y-4">
        <InicioQuickActions clientes={clientes} zonas={zonas} />
        <Suspense
          fallback={
            <div className="h-12 animate-pulse rounded-2xl bg-muted/60 sm:h-14" />
          }
        >
          <InicioSearchBar defaultQ={q} />
        </Suspense>
        <KpiCards counts={counts} estados={INICIO_KPI} />
      </div>

      <InicioPortalCargasBanner cargas={portalCargas} />

      <InicioTiendasPendientesBanner tiendas={tiendasPendientes} />

      <InicioChoferesDia choferes={choferesHoy} />

      <InicioReprogramables
        envios={reprogramablesMapped}
        choferes={choferesOptions}
      />

      {empty && (
        <div className="rounded-2xl border bg-card px-6 py-10 text-center">
          <p className="font-medium">Sin resultados para “{q}”</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Probá con menos letras, otro teléfono o el nombre de la tienda.
          </p>
        </div>
      )}

      {results.choferes.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Truck className="size-3.5" />
            Choferes ({results.choferes.length})
          </h2>
          <ul className="surface-card divide-y overflow-hidden">
            {results.choferes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/choferes/${c.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Truck className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.nombre}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.telefono}
                      {c.email ? ` · ${c.email}` : ""}
                      {" · "}
                      {c.rutasCount} ruta{c.rutasCount === 1 ? "" : "s"}
                      {!c.activo ? " · inactivo" : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.clientes.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Building2 className="size-3.5" />
            Tiendas / clientes ({results.clientes.length})
          </h2>
          <ul className="surface-card divide-y overflow-hidden">
            {results.clientes.map((c) => (
              <li key={c.id}>
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.nombre}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.enviosCount} pedido{c.enviosCount === 1 ? "" : "s"}
                      {c.telefono ? ` · ${c.telefono}` : ""}
                      {c.email ? ` · ${c.email}` : ""}
                    </span>
                  </span>
                  <Link
                    href={`/admin/envios?clienteId=${c.id}`}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Ver pedidos
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.envios.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Package className="size-3.5" />
            Pedidos ({results.envios.length}
            {results.envios.length >= 40 ? "+" : ""})
          </h2>
          <ul className="surface-card divide-y overflow-hidden">
            {results.envios.map((e, i) => (
              <li key={e.id}>
                <Link
                  href={`/admin/envios/${e.id}`}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/40",
                    i % 2 === 1 && "bg-muted/10",
                  )}
                >
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-primary">
                        {e.codigo.slice(0, 8)}
                      </span>
                      <EstadoBadge estado={e.estado as EstadoEnvio} />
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
                      {e.clienteNombre}
                      {e.choferNombre ? ` · Chofer ${e.choferNombre}` : ""}
                      {" · "}
                      {e.direccion}
                    </span>
                  </span>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
