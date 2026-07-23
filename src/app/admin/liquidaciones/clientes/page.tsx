import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { ClientesLiquidacionList } from "@/components/liquidaciones/clientes-liquidacion-list";
import { getClientesLiquidacionResumen } from "@/lib/liquidaciones/cliente-saldo";
import { formatMoney } from "@/lib/liquidaciones/format";

export default async function LiquidacionesClientesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const clientes = await getClientesLiquidacionResumen(logisticaId);

  const totalSinLiquidar = clientes.reduce(
    (a, c) => a + c.sinLiquidarMonto,
    0,
  );
  const totalSinLiquidarCount = clientes.reduce(
    (a, c) => a + c.sinLiquidarCount,
    0,
  );
  const totalPorCobrar = clientes.reduce((a, c) => a + c.porCobrar, 0);

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-2 gap-3">
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Sin liquidar</p>
          <p className="text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {formatMoney(totalSinLiquidar)}
          </p>
          <p className="text-xs text-muted-foreground">
            {totalSinLiquidarCount} entrega
            {totalSinLiquidarCount === 1 ? "" : "s"} sin facturar
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Por cobrar</p>
          <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatMoney(totalPorCobrar)}
          </p>
          <p className="text-xs text-muted-foreground">
            Liquidaciones cerradas sin pagar
          </p>
        </div>
      </div>

      <ClientesLiquidacionList clientes={clientes} />

      <p className="text-xs text-muted-foreground">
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
