import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { ClientesLiquidacionList } from "@/components/liquidaciones/clientes-liquidacion-list";
import { getClientesLiquidacionResumen } from "@/lib/liquidaciones/cliente-saldo";

export default async function LiquidacionesClientesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const clientes = await getClientesLiquidacionResumen(logisticaId);

  return (
    <div className="space-y-5 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:space-y-6 md:pb-0">
      <div>
        <Link
          href="/admin/liquidaciones"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Liquidaciones
        </Link>
        <PageHeader
          title="Clientes — cobrar"
          description="Envíos entregados sin liquidar y facturas pendientes de cobro."
        />
      </div>

      <ClientesLiquidacionList clientes={clientes} />

      <p className="text-xs leading-relaxed text-muted-foreground">
        Tarifas por cordón se configuran en{" "}
        <Link href="/admin/clientes" className="underline">
          Clientes
        </Link>
        . Solo cuentan envíos <strong>ENTREGADO</strong> que aún no entraron en
        ninguna liquidación.
      </p>
    </div>
  );
}
