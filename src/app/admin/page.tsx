import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { DashboardMetricCard } from "@/components/admin/dashboard/dashboard-metric-card";
import { DashboardLiveBanner } from "@/components/admin/dashboard/dashboard-live-banner";
// TEMP oculto — no borrar
// import { DashboardQuickActions } from "@/components/admin/dashboard/dashboard-quick-actions";
// import { TestNotificationsPanelLazy } from "@/components/admin/dashboard/test-notifications-panel-lazy";
import { RutasAtrasadasAlert } from "@/components/admin/rutas-atrasadas-alert";
import { InformesDailyChart } from "@/components/informes/informes-daily-chart";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { getDashboardDailyChart } from "@/lib/informes/query";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import { sinRutasFuturas } from "@/lib/asignacion/dia-plan";
import {
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
// TEMP oculto — no borrar
// import {
//   isWhatsAppConfigured,
//   whatsAppTestPhone,
//   whatsAppTestTemplate,
// } from "@/lib/whatsapp/config";
// import { isEmailConfigured } from "@/lib/email/config";
import { cn } from "@/lib/utils";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  Package,
  Truck,
  CheckCircle2,
  Route,
  Clock,
  // Map,
  // Tag,
  // Radio,
} from "lucide-react";

import { todayRangeAr, formatDateAr } from "@/lib/timezone-ar";
import {
  ESTADO_RUTA_PILL_CLASS,
  estadoRutaLabel,
  estadoRutaReal,
} from "@/lib/asignacion/estado-ruta";

function dayRange() {
  return todayRangeAr();
}

async function DashboardChart({ logisticaId }: { logisticaId: string }) {
  const daily = await getDashboardDailyChart(7, logisticaId);
  return (
    <section className="surface-card p-5">
      <h2 className="font-semibold">Últimos 7 días</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Entregas, fallos y altas de envíos
      </p>
      <div className="mt-4">
        <InformesDailyChart data={daily} />
      </div>
    </section>
  );
}

function ChartFallback() {
  return (
    <section className="surface-card p-5">
      <h2 className="font-semibold">Últimos 7 días</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Cargando gráfico…</p>
      <div className="mt-4 h-56 animate-pulse rounded-xl bg-muted/60" />
    </section>
  );
}

export default async function AdminDashboardPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const envioScope = envioWhereLogistica(logisticaId);
  const rutaScope = rutaWhereLogistica(logisticaId);
  const today = dayRange();
  const fechaLabel = formatDateAr(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: undefined,
  });

  const [
    counts,
    entregadosHoy,
    fallidosHoy,
    enviosHoy,
    rutasActivas,
    rutasHoy,
    recientes,
    rutasAtrasadas,
  ] = await Promise.all([
    prisma.envio.groupBy({
      by: ["estado"],
      where: envioScope,
      _count: { _all: true },
    }),
    prisma.envio.count({
      where: { estado: "ENTREGADO", updatedAt: today, ...envioScope },
    }),
    prisma.envio.count({
      where: { estado: "FALLIDO", updatedAt: today, ...envioScope },
    }),
    prisma.envio.count({ where: { createdAt: today, ...envioScope } }),
    prisma.ruta.count({ where: { estado: "EN_CURSO", ...rutaScope } }),
    prisma.ruta.findMany({
      where: { fecha: today, ...rutaScope },
      include: {
        chofer: { include: { user: { select: { nombre: true } } } },
        envios: { select: { estado: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.envio.findMany({
      where: envioScope,
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        destinatario: true,
        estado: true,
        cliente: { select: { nombre: true } },
      },
    }),
    // Una ruta de mañana nunca está "atrasada".
    getRutasAtrasadas(logisticaId, 5).then((r) => sinRutasFuturas(r)),
  ]);

  const byEstado = Object.fromEntries(
    counts.map((c) => [c.estado, c._count._all]),
  ) as Partial<Record<EstadoEnvio, number>>;

  const pendientes = byEstado.PENDIENTE ?? 0;
  const enCurso = (byEstado.EN_CAMINO ?? 0) + (byEstado.ASIGNADO ?? 0);

  const intentosHoy = entregadosHoy + fallidosHoy;
  const tasaEntregaHoy =
    intentosHoy > 0 ? Math.round((entregadosHoy / intentosHoy) * 100) : null;

  /* TEMP oculto — no borrar
  const quickActions = [
    {
      href: "/admin/en-vivo",
      label: "Centro en vivo",
      description: "Estado operativo en tiempo real",
      icon: Radio,
      primary: true,
    },
    {
      href: "/admin/envios",
      label: "Envíos",
      description: "Listado, filtros e importación",
      icon: Package,
    },
    {
      href: "/admin/rutas",
      label: "Rutas",
      description: "Armar y editar hojas de ruta",
      icon: Route,
    },
    {
      href: "/admin/etiquetas",
      label: "Etiquetas",
      description: "Imprimir códigos de barras",
      icon: Tag,
    },
    {
      href: "/admin/mapa",
      label: "Mapa del día",
      description: "Paradas geolocalizadas",
      icon: Map,
    },
  ];
  */

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Dashboard"
        description={`Resumen operativo — ${fechaLabel}`}
      />

      <DashboardLiveBanner
        rutasActivas={rutasActivas}
        enCurso={enCurso}
        pendientes={pendientes}
        tasaEntregaHoy={tasaEntregaHoy}
      />

      {rutasAtrasadas.length > 0 ? (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} compact />
      ) : null}

      <section aria-labelledby="dashboard-kpis">
        <h2 id="dashboard-kpis" className="sr-only">
          Indicadores clave
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <DashboardMetricCard
            label="Envíos hoy"
            value={enviosHoy}
            href="/admin/envios"
            icon={Package}
            tone="primary"
            hint="Altas del día"
          />
          <DashboardMetricCard
            label="No asignados"
            value={pendientes}
            href="/admin/envios?estado=PENDIENTE"
            icon={Clock}
            tone="neutral"
            hint="Sin ruta asignada"
          />
          <DashboardMetricCard
            label="En calle"
            value={enCurso}
            href="/admin/envios?estado=EN_CAMINO"
            icon={Truck}
            tone="amber"
            hint="Asignados + en camino"
          />
          <DashboardMetricCard
            label="Entregados hoy"
            value={entregadosHoy}
            href="/admin/envios?estado=ENTREGADO"
            icon={CheckCircle2}
            tone="green"
            hint={
              tasaEntregaHoy != null ? `${tasaEntregaHoy}% éxito` : undefined
            }
          />
          <DashboardMetricCard
            label="Rutas activas"
            value={rutasActivas}
            href="/admin/rutas"
            icon={Route}
            tone="primary"
            hint={`${rutasAtrasadas.length} atrasada(s)`}
          />
        </div>
      </section>

      <Suspense fallback={<ChartFallback />}>
        <DashboardChart logisticaId={logisticaId} />
      </Suspense>

      <div className="grid gap-6 xl:grid-cols-12">
        <section className="surface-card p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Rutas de hoy</h2>
              <p className="text-xs text-muted-foreground">
                {rutasActivas} activa{rutasActivas !== 1 ? "s" : ""} ahora
              </p>
            </div>
            <Link
              href="/admin/rutas"
              className="interactive text-sm font-medium text-primary"
            >
              Ver todas
            </Link>
          </div>

          {rutasHoy.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-muted/30 px-4 py-10 text-center">
              <Route className="mx-auto size-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-muted-foreground">
                Sin rutas hoy
              </p>
              <Link
                href="/admin/rutas"
                className="interactive mt-3 inline-block text-sm font-medium text-primary"
              >
                Crear ruta
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {rutasHoy.map((ruta) => {
                const total = ruta.envios.length;
                const ok = ruta.envios.filter(
                  (e) => e.estado === "ENTREGADO",
                ).length;
                const fail = ruta.envios.filter(
                  (e) => e.estado === "FALLIDO",
                ).length;
                const pct = total ? Math.round((ok / total) * 100) : 0;
                const estadoRuta = estadoRutaReal(ruta);

                return (
                  <li key={ruta.id}>
                    <Link
                      href={`/admin/rutas/${ruta.id}`}
                      className="interactive block rounded-xl border border-border/80 p-3.5 transition-colors duration-200 hover:bg-muted/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">
                              {ruta.chofer.user.nombre}
                            </p>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                ESTADO_RUTA_PILL_CLASS[estadoRuta],
                              )}
                            >
                              {estadoRutaLabel(estadoRuta)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                            {ok} entregados · {fail} fallidos · {total} paradas
                          </p>
                        </div>
                        <span className="shrink-0 text-lg font-bold tabular-nums text-foreground">
                          {pct}%
                        </span>
                      </div>
                      <div
                        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
                        role="presentation"
                      >
                        <div
                          className={cn(
                            "h-full rounded-full transition-[width] duration-300",
                            pct >= 80
                              ? "bg-primary"
                              : pct >= 40
                                ? "bg-amber-500"
                                : "bg-muted-foreground/40",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="surface-card p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Envíos recientes</h2>
            <Link
              href="/admin/envios"
              className="interactive text-sm font-medium text-primary"
            >
              Ver todos
            </Link>
          </div>

          <ul className="divide-y divide-border">
            {recientes.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/admin/envios/${e.id}`}
                  className="interactive flex items-center justify-between gap-3 py-3 transition-colors duration-200 hover:bg-muted/30"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.destinatario}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.cliente.nombre}
                    </p>
                  </div>
                  <EstadoBadge estado={e.estado} showDot={false} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* TEMP oculto — no borrar
      <DashboardQuickActions actions={quickActions} />

      <TestNotificationsPanelLazy
        whatsAppConfigured={isWhatsAppConfigured()}
        emailConfigured={isEmailConfigured()}
        defaultPhone={whatsAppTestPhone()}
        defaultEmail={process.env.EMAIL_TEST_TO?.trim() ?? ""}
        template={whatsAppTestTemplate()}
      />
      */}
    </div>
  );
}
