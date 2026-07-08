import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { DashboardMetricCard } from "@/components/admin/dashboard/dashboard-metric-card";
import { InformesPeriodTabs } from "@/components/informes/informes-period-tabs";
import { InformesDailyChart } from "@/components/informes/informes-daily-chart";
import { InformesStatusBars } from "@/components/informes/informes-status-bars";
import { InformesRankingTable } from "@/components/informes/informes-ranking-table";
import { InformesMotivosList } from "@/components/informes/informes-motivos-list";
import {
  getInformesData,
  parseInformesPeriod,
} from "@/lib/informes/query";
import { InformesExportMenu } from "@/components/informes/informes-export-menu";
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  Percent,
  Route,
} from "lucide-react";

type PageProps = {
  searchParams: Promise<{ dias?: string }>;
};

function periodLabel(from: string, to: string) {
  const fmt = (s: string) =>
    new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
    }).format(new Date(`${s}T12:00:00`));
  return `${fmt(from)} – ${fmt(to)}`;
}

export default async function InformesPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { dias } = await searchParams;
  const period = parseInformesPeriod(dias);
  const data = await getInformesData(period, logisticaId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Informes"
        description={`Analytics operativos · ${periodLabel(data.from, data.to)}`}
      >
        <InformesExportMenu period={period} />
      </PageHeader>

      <Suspense fallback={null}>
        <InformesPeriodTabs active={period} />
      </Suspense>

      <section aria-labelledby="informes-kpis">
        <h2 id="informes-kpis" className="sr-only">
          Indicadores del período
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <DashboardMetricCard
            label="Envíos creados"
            value={data.kpis.creados}
            href="/admin/envios"
            icon={Package}
            tone="neutral"
          />
          <DashboardMetricCard
            label="Entregados"
            value={data.kpis.entregados}
            href="/admin/envios?estado=ENTREGADO"
            icon={CheckCircle2}
            tone="green"
          />
          <DashboardMetricCard
            label="Fallidos"
            value={data.kpis.fallidos}
            href="/admin/envios?estado=FALLIDO"
            icon={AlertTriangle}
            tone="red"
          />
          <DashboardMetricCard
            label="Tasa éxito"
            value={`${data.kpis.tasaExito}%`}
            href="/admin/informes"
            icon={Percent}
            tone="primary"
            hint="Entregados / intentos"
          />
          <DashboardMetricCard
            label="Rutas"
            value={data.kpis.rutas}
            href="/admin/rutas"
            icon={Route}
            tone="neutral"
          />
          <DashboardMetricCard
            label="Rutas cerradas"
            value={data.kpis.rutasFinalizadas}
            href="/admin/rutas"
            icon={Route}
            tone="primary"
            hint="Finalizadas en período"
          />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card p-4 lg:col-span-2">
          <h3 className="font-semibold">Actividad diaria</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Entregas, fallos y altas de envíos
          </p>
          <div className="mt-4">
            <InformesDailyChart data={data.daily} />
          </div>
        </div>

        <div className="surface-card p-4">
          <h3 className="font-semibold">Estado de envíos creados</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Distribución al cierre del período
          </p>
          <div className="mt-4">
            <InformesStatusBars items={data.porEstado} />
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card overflow-hidden p-4">
          <h3 className="font-semibold">Performance choferes</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Top 10 por entregas + fallos en el período
          </p>
          <div className="mt-3">
            <InformesRankingTable
              rows={data.choferes}
              linkPrefix="/admin/choferes"
              emptyLabel="Sin entregas registradas en el período"
            />
          </div>
        </div>

        <div className="surface-card overflow-hidden p-4">
          <h3 className="font-semibold">Performance clientes</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Volumen entregado por cliente
          </p>
          <div className="mt-3">
            <InformesRankingTable
              rows={data.clientes}
              emptyLabel="Sin actividad de clientes en el período"
            />
          </div>
        </div>
      </div>

      <div className="surface-card p-4">
        <h3 className="font-semibold">Motivos de fallo</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Lo que más aparece cuando no se entrega
        </p>
        <div className="mt-4 max-w-xl">
          <InformesMotivosList items={data.motivosFallido} />
        </div>
      </div>
    </div>
  );
}
