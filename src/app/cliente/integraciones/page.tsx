import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteIntegracionesPanel } from "@/components/cliente/cliente-integraciones-panel";
import { ClientePedidosBandeja } from "@/components/cliente/cliente-pedidos-bandeja";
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
  const clienteId = session.user.clienteId!;

  const [integraciones, pedidos] = await Promise.all([
    prisma.integracion.findMany({
      where: { clienteId },
      include: { _count: { select: { envios: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.pedidoIntegracion.findMany({
      where: { clienteId, estado: "PENDIENTE_REVISION" },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        plataforma: true,
        externalId: true,
        externalOrderNumber: true,
        destinatario: true,
        direccion: true,
        telefono: true,
        createdAt: true,
        integracion: { select: { storeName: true, storeId: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos"
        description="Los pedidos de tus tiendas conectadas llegan a la bandeja — vos elegís cuáles mandar a logística"
      />

      {connected ? (
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-950 dark:text-emerald-100">
          Tienda conectada: <strong>{decodeURIComponent(connected)}</strong>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {decodeURIComponent(error)}
        </div>
      ) : null}

      <ClientePedidosBandeja pedidos={pedidos} />

      <ClienteIntegracionesPanel
        integraciones={integraciones}
        tnConfigured={isTiendanubeConfigured()}
        mlConfigured={isMercadolibreConfigured()}
      />
    </div>
  );
}
