import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { DashboardMetricCard } from "@/components/admin/dashboard/dashboard-metric-card";
import { InformesPeriodTabs } from "@/components/informes/informes-period-tabs";
import { InformesRankingTable } from "@/components/informes/informes-ranking-table";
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
} from "lucide-react";

type PageProps = {
  searchParams: Promise<{ dias?: string }>;
};

export default async function InformesPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { dias } = await searchParams;
  const period = parseInformesPeriod(dias);
  const data = await getInformesData(period, logisticaId);

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      <PageHeader title="Informes" actionsAlign="title">
        <InformesExportMenu period={period} />
      </PageHeader>

      <Suspense fallback={null}>
        <InformesPeriodTabs active={period} />
      </Suspense>

      <section aria-labelledby="informes-kpis">
        <h2 id="informes-kpis" className="sr-only">
          Indicadores del período
        </h2>
        <div className="grid grid-cols-2 gap-3">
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
        </div>
      </section>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="surface-card min-w-0 overflow-hidden p-4">
          <h3 className="font-semibold">Performance choferes</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Top 10 por entregas + fallos en el período
          </p>
          <div className="mt-3 min-w-0 overflow-x-auto">
            <InformesRankingTable
              rows={data.choferes}
              linkPrefix="/admin/choferes"
              emptyLabel="Sin entregas registradas en el período"
            />
          </div>
        </div>

        <div className="surface-card min-w-0 overflow-hidden p-4">
          <h3 className="font-semibold">Performance clientes</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Volumen entregado por cliente
          </p>
          <div className="mt-3 min-w-0 overflow-x-auto">
            <InformesRankingTable
              rows={data.clientes}
              emptyLabel="Sin actividad de clientes en el período"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
