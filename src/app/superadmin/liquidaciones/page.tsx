import { requireSuperAdmin } from "@/lib/tenant";
import { getLiquidacionesPlatformPanelData } from "@/lib/superadmin/liquidaciones-query";
import { LiquidacionesPanel } from "@/components/superadmin/liquidaciones-panel";

export default async function SuperadminLiquidacionesPage() {
  await requireSuperAdmin();

  let loadError: string | null = null;
  let kpis = {
    sinLiquidar: 0,
    facturacionPendiente: 0,
    emitidasPendientesPago: 0,
    emitidasImporte: 0,
    totalCobradoMes: 0,
  };
  let rows: Awaited<
    ReturnType<typeof getLiquidacionesPlatformPanelData>
  >["rows"] = [];

  try {
    const data = await getLiquidacionesPlatformPanelData();
    kpis = data.kpis;
    rows = data.rows;
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Error desconocido al cargar datos";
  }

  return (
    <LiquidacionesPanel kpis={kpis} rows={rows} loadError={loadError} />
  );
}
