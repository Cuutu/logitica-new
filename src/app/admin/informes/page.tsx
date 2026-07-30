import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { InformesPeriodTabs } from "@/components/informes/informes-period-tabs";
import { InformesRankingTable } from "@/components/informes/informes-ranking-table";
import { InformesKpiCard } from "@/components/informes/informes-kpi-card";
import {
  InformesMobileKpiCard,
  intentosHintCompact,
} from "@/components/informes/informes-mobile-kpi";
import { InformesEvolutionChart } from "@/components/informes/informes-evolution-chart";
import { InformesEvolutionMobile } from "@/components/informes/informes-evolution-mobile";
import { getInformesData } from "@/lib/informes/query";
import { InformesExportMenu } from "@/components/informes/informes-export-menu";
import type { InformesData } from "@/lib/informes/types";
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  Percent,
} from "lucide-react";

type PageProps = {
  searchParams: Promise<{
    dias?: string;
    desde?: string;
    hasta?: string;
  }>;
};

function PeriodBlock({ data }: { data: InformesData }) {
  return (
    <Suspense fallback={null}>
      <InformesPeriodTabs
        active={data.period}
        from={data.from}
        to={data.to}
        rangeLabel={data.rangeLabel}
      />
    </Suspense>
  );
}

function RankingsBlock({ data }: { data: InformesData }) {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-stretch">
      <div className="surface-card flex min-w-0 flex-col overflow-hidden p-4">
        <h3 className="font-semibold">Performance de choferes</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Top 10 por entregas + fallos en el período
        </p>
        <div className="mt-2 min-w-0 flex-1 md:mt-3">
          <InformesRankingTable
            rows={data.choferes}
            linkPrefix="/admin/choferes"
            emptyLabel="Sin entregas registradas en el período"
          />
        </div>
      </div>

      <div className="surface-card flex min-w-0 flex-col overflow-hidden p-4">
        <h3 className="font-semibold">Performance de clientes</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Volumen entregado por cliente · Top 10 del período
        </p>
        <div className="mt-2 min-w-0 flex-1 md:mt-3">
          <InformesRankingTable
            rows={data.clientes}
            emptyLabel="Sin actividad de clientes en el período"
          />
        </div>
      </div>
    </div>
  );
}

/** Layout móvil (&lt; md). */
function InformesMobile({ data }: { data: InformesData }) {
  return (
    <div className="space-y-3 md:hidden">
      <PeriodBlock data={data} />

      <section aria-labelledby="informes-kpis-mobile" className="pt-1">
        <h2 id="informes-kpis-mobile" className="sr-only">
          Indicadores del período
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <InformesMobileKpiCard
            label="Creados"
            value={data.kpis.creados}
            href="/admin/envios"
            icon={Package}
            tone="neutral"
          />
          <InformesMobileKpiCard
            label="Entregados"
            value={data.kpis.entregados}
            href="/admin/envios?estado=ENTREGADO"
            icon={CheckCircle2}
            tone="green"
          />
          <InformesMobileKpiCard
            label="Fallidos"
            value={data.kpis.fallidos}
            href="/admin/envios?estado=FALLIDO"
            icon={AlertTriangle}
            tone="red"
          />
          <InformesMobileKpiCard
            label="Tasa de éxito"
            value={`${data.kpis.tasaExito}%`}
            href="/admin/informes"
            icon={Percent}
            tone="primary"
            hint={intentosHintCompact(
              data.kpis.entregados,
              data.kpis.intentos,
            )}
          />
        </div>
      </section>

      <InformesEvolutionMobile
        data={data.chart}
        summary={data.chartSummary}
        granularity={data.chartGranularity}
      />

      <RankingsBlock data={data} />
    </div>
  );
}

/** Layout desktop (≥ md) — intacto respecto al dashboard nuevo. */
function InformesDesktop({ data }: { data: InformesData }) {
  return (
    <div className="hidden space-y-6 md:block">
      <PeriodBlock data={data} />

      <section aria-labelledby="informes-kpis">
        <h2 id="informes-kpis" className="sr-only">
          Indicadores del período
        </h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <InformesKpiCard
            label="Envíos creados"
            value={data.kpis.creados}
            href="/admin/envios"
            icon={Package}
            tone="neutral"
            delta={data.deltas.creados}
            deltaOpts={{
              unitSingular: "envío",
              unitPlural: "envíos",
            }}
          />
          <InformesKpiCard
            label="Entregados"
            value={data.kpis.entregados}
            href="/admin/envios?estado=ENTREGADO"
            icon={CheckCircle2}
            tone="green"
            delta={data.deltas.entregados}
            deltaOpts={{
              unitSingular: "entrega",
              unitPlural: "entregas",
            }}
          />
          <InformesKpiCard
            label="Fallidos"
            value={data.kpis.fallidos}
            href="/admin/envios?estado=FALLIDO"
            icon={AlertTriangle}
            tone="red"
            delta={data.deltas.fallidos}
            deltaOpts={{
              unitSingular: "fallo",
              unitPlural: "fallos",
              invert: true,
            }}
          />
          <InformesKpiCard
            label="Tasa de éxito"
            value={`${data.kpis.tasaExito}%`}
            href="/admin/informes"
            icon={Percent}
            tone="primary"
            delta={data.deltas.tasaExito}
            deltaOpts={{
              unitSingular: "punto",
              unitPlural: "puntos",
              asRate: true,
            }}
            entregados={data.kpis.entregados}
            intentos={data.kpis.intentos}
          />
        </div>
      </section>

      <section
        aria-labelledby="informes-evolucion"
        className="surface-card min-w-0 overflow-hidden p-4"
      >
        <h2 id="informes-evolucion" className="sr-only">
          Evolución de envíos
        </h2>
        <InformesEvolutionChart
          data={data.chart}
          summary={data.chartSummary}
          granularity={data.chartGranularity}
        />
      </section>

      <RankingsBlock data={data} />
    </div>
  );
}

export default async function InformesPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const params = await searchParams;
  const data = await getInformesData(
    {
      dias: params.dias,
      desde: params.desde,
      hasta: params.hasta,
    },
    logisticaId,
  );

  return (
    <div className="min-w-0 space-y-3 overflow-x-hidden pb-2 md:space-y-6 md:pb-0">
      <PageHeader title="Informes" actionsAlign="title">
        <InformesExportMenu
          period={data.period}
          from={data.from}
          to={data.to}
        />
      </PageHeader>

      <InformesMobile data={data} />
      <InformesDesktop data={data} />
    </div>
  );
}
