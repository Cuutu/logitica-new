import { requireSuperAdmin } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { NuevaLiquidacionForm } from "@/components/superadmin/nueva-liquidacion-form";

export default async function NuevaLiquidacionPage({
  searchParams,
}: {
  searchParams: Promise<{ logisticaId?: string }>;
}) {
  await requireSuperAdmin();
  const sp = await searchParams;

  const logisticas = await prisma.logistica.findMany({
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, slug: true },
  });

  return (
    <NuevaLiquidacionForm
      logisticas={logisticas}
      defaultLogisticaId={sp.logisticaId}
    />
  );
}
