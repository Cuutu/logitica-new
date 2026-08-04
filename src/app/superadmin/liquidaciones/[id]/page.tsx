import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/tenant";
import { getLiquidacionPlatformDetail } from "@/lib/superadmin/liquidaciones-query";
import { LiquidacionDetailView } from "@/components/superadmin/liquidacion-detail-view";

export default async function LiquidacionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;
  const liquidacion = await getLiquidacionPlatformDetail(id);
  if (!liquidacion) notFound();

  return (
    <LiquidacionDetailView
      liquidacion={{
        id: liquidacion.id,
        estado: liquidacion.estado,
        periodoDesde: liquidacion.periodoDesde.toISOString(),
        periodoHasta: liquidacion.periodoHasta.toISOString(),
        cantidadEnvios: liquidacion.cantidadEnvios,
        precioUnitario: Number(liquidacion.precioUnitario),
        importeTotal: Number(liquidacion.importeTotal),
        emitidaAt: liquidacion.emitidaAt?.toISOString() ?? null,
        pagadaAt: liquidacion.pagadaAt?.toISOString() ?? null,
        anuladaAt: liquidacion.anuladaAt?.toISOString() ?? null,
        createdAt: liquidacion.createdAt.toISOString(),
        logistica: liquidacion.logistica,
        items: liquidacion.items.map((it) => ({
          id: it.id,
          envioId: it.envioId,
          codigo: it.envio.codigo,
          destinatario: it.envio.destinatario,
          entregadoAt: it.entregadoAt.toISOString(),
          importe: Number(it.importe),
        })),
      }}
    />
  );
}
