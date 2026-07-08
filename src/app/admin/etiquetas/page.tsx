import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireAdminPanel } from "@/lib/admin-access";
import { PageHeader } from "@/components/admin/page-header";
import { EtiquetasFilters } from "@/components/etiquetas/etiquetas-filters";
import { EtiquetasWorkspace } from "@/components/etiquetas/etiquetas-workspace";
import { fetchLabelsForEtiquetasPage } from "@/lib/etiquetas/fetch";
import { clienteWhereLogistica, requireLogisticaScope } from "@/lib/tenant";

type PageProps = {
  searchParams: Promise<{
    estado?: string;
    clienteId?: string;
    fecha?: string;
    q?: string;
  }>;
};

export default async function AdminEtiquetasPage({ searchParams }: PageProps) {
  await requireAdminPanel();
  const { logisticaId } = await requireLogisticaScope();
  const params = await searchParams;
  const vistaPorImprimir = !params.estado || params.estado === "pendientes";

  const [envios, clientes] = await Promise.all([
    fetchLabelsForEtiquetasPage(logisticaId, {
      estado: params.estado,
      clienteId: params.clienteId,
      fecha: params.fecha,
      q: params.q,
    }),
    prisma.cliente.findMany({
      where: clienteWhereLogistica(logisticaId),
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Etiquetas"
        description={
          vistaPorImprimir
            ? `Generá e imprimí etiquetas con código de barras y QR — ${envios.length} envío(s) por imprimir`
            : `Generá e imprimí etiquetas con código de barras y QR — ${envios.length} envío(s)`
        }
      />

      <div className="sticky top-[57px] z-20 -mx-4 bg-background/95 px-4 py-3 backdrop-blur md:-mx-0 md:rounded-xl md:border md:px-4 md:shadow-sm">
        <Suspense
          fallback={
            <div className="h-14 animate-pulse rounded-lg bg-muted/60" />
          }
        >
          <EtiquetasFilters clientes={clientes} />
        </Suspense>
      </div>

      <EtiquetasWorkspace envios={envios} />
    </div>
  );
}
