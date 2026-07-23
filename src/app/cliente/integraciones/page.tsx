import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteIntegracionesPanel } from "@/components/cliente/cliente-integraciones-panel";
import { PageHeader } from "@/components/admin/page-header";
import { isTiendanubeConfigured } from "@/lib/tiendanube/config";
import { isMercadolibreConfigured } from "@/lib/mercadolibre/config";

type PageProps = {
  searchParams: Promise<{ connected?: string; error?: string }>;
};

export default async function ClienteIntegracionesPage({
  searchParams,
}: PageProps) {
  const session = await requireCliente();
  const { connected, error } = await searchParams;

  const integraciones = await prisma.integracion.findMany({
    where: { clienteId: session.user.clienteId! },
    include: { _count: { select: { envios: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mis tiendas"
        description="Conectá tu e-commerce — pedidos entran solos como envíos"
      />

      {connected ? (
        <div className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm">
          Tienda conectada: <strong>{decodeURIComponent(connected)}</strong>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {decodeURIComponent(error)}
        </div>
      ) : null}

      <ClienteIntegracionesPanel
        integraciones={integraciones}
        tnConfigured={isTiendanubeConfigured()}
        mlConfigured={isMercadolibreConfigured()}
      />
    </div>
  );
}
