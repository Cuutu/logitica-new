import { requireSuperAdmin } from "@/lib/tenant";
import { getLogisticasPanelData } from "@/lib/superadmin/logisticas-query";
import {
  LogisticasPanel,
  type LogisticaPanelRow,
  type LogisticasPanelKpis,
} from "@/components/superadmin/logisticas-panel";

export default async function LogisticasListPage() {
  await requireSuperAdmin();

  let kpis: LogisticasPanelKpis = {
    activas: 0,
    entregadosEsteMes: 0,
    sinLiquidar: 0,
    facturacionPendiente: 0,
  };
  let serialized: LogisticaPanelRow[] = [];
  let loadError: string | null = null;

  try {
    const data = await getLogisticasPanelData();
    kpis = data.kpis;
    serialized = data.rows.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      slug: r.slug,
      activa: r.activa,
      createdAt: r.createdAt.toISOString(),
      adminEmail: r.adminEmail,
      adminNombre: r.adminNombre,
      clientes: r.clientes,
      choferes: r.choferes,
      entregadosEsteMes: r.entregadosEsteMes,
      precioPorEntrega: r.precioPorEntrega,
      sinLiquidar: r.sinLiquidar,
      importePendiente: r.importePendiente,
      ultimaActividad: r.ultimaActividad.toISOString(),
    }));
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Error desconocido al cargar datos";
  }

  return (
    <LogisticasPanel kpis={kpis} rows={serialized} loadError={loadError} />
  );
}
