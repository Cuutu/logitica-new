import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteIntegracionesPanel } from "@/components/cliente/cliente-integraciones-panel";
import { isTiendanubeConfigured } from "@/lib/tiendanube/config";
import { isMercadolibreConfigured } from "@/lib/mercadolibre/config";

type PageProps = {
  searchParams: Promise<{ connected?: string; error?: string }>;
};

export default async function ClienteIntegracionesPage({ searchParams }: PageProps) {
  const session = await requireCliente();
  const { connected, error } = await searchParams;

  const integraciones = await prisma.integracion.findMany({
    where: { clienteId: session.user.clienteId! },
    include: { _count: { select: { envios: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mis tiendas</h1>
        <p className="text-sm text-muted-foreground">
          Conectá tu e-commerce — pedidos entran solos como envíos
        </p>
      </div>

      {connected && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Tienda conectada: <strong>{decodeURIComponent(connected)}</strong>
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {decodeURIComponent(error)}
        </div>
      )}

      <ClienteIntegracionesPanel
        integraciones={integraciones}
        tnConfigured={isTiendanubeConfigured()}
        mlConfigured={isMercadolibreConfigured()}
      />
    </div>
  );
}
