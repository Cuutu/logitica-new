import { requireSuperAdmin } from "@/lib/tenant";
import { getSuperadminAuditoria } from "@/lib/superadmin/auditoria-query";
import { AuditoriaPanel } from "@/components/superadmin/auditoria-panel";

type SearchParams = Promise<{
  q?: string;
  logisticaId?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
  page?: string;
}>;

export default async function SuperadminAuditoriaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const filters = {
    q: sp.q?.trim() || undefined,
    logisticaId: sp.logisticaId || undefined,
    accion: sp.accion || undefined,
    desde: sp.desde || undefined,
    hasta: sp.hasta || undefined,
  };

  let loadError: string | null = null;
  let data: Awaited<ReturnType<typeof getSuperadminAuditoria>> | null = null;

  try {
    data = await getSuperadminAuditoria({ ...filters, page });
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Error al cargar auditoría";
  }

  return (
    <AuditoriaPanel
      rows={data?.rows ?? []}
      total={data?.total ?? 0}
      page={data?.page ?? 1}
      pageSize={data?.pageSize ?? 50}
      totalPages={data?.totalPages ?? 1}
      logisticas={data?.logisticas ?? []}
      acciones={data?.acciones ?? []}
      filters={filters}
      loadError={loadError}
    />
  );
}
