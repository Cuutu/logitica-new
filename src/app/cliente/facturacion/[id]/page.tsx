import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { formatMoney } from "@/lib/liquidaciones/calc";
import { ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { LiquidacionPdfLink } from "@/components/cliente/liquidacion-pdf-link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EstadoBadge } from "@/components/envios/estado-badge";

type PageProps = { params: Promise<{ id: string }> };

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function ClienteLiquidacionDetailPage({ params }: PageProps) {
  const session = await requireCliente();
  const { id } = await params;

  const liquidacion = await prisma.liquidacionCliente.findFirst({
    where: {
      id,
      clienteId: session.user.clienteId!,
      estado: { not: "BORRADOR" },
    },
  });

  if (!liquidacion) notFound();

  const envios = await prisma.envio.findMany({
    where: {
      clienteId: session.user.clienteId!,
      estado: { in: ["ENTREGADO", "FALLIDO"] },
      updatedAt: {
        gte: liquidacion.periodoDesde,
        lte: liquidacion.periodoHasta,
      },
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      direccion: true,
      estado: true,
      origen: true,
      updatedAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <Link
        href="/cliente/facturacion"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2")}
      >
        ← Facturación
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Liquidación</h1>
          <p className="text-sm text-muted-foreground">
            {fmtDate(liquidacion.periodoDesde)} – {fmtDate(liquidacion.periodoHasta)}
          </p>
        </div>
        <LiquidacionPdfLink id={liquidacion.id} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Entregas</p>
          <p className="text-2xl font-bold tabular-nums">{liquidacion.entregas}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Fallidos</p>
          <p className="text-2xl font-bold tabular-nums">{liquidacion.fallidos}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Tarifa unit.</p>
          <p className="text-lg font-bold tabular-nums">
            {formatMoney(Number(liquidacion.tarifaUnit))}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="text-2xl font-bold tabular-nums">
            {formatMoney(Number(liquidacion.total))}
          </p>
        </div>
      </div>

      <div>
        <Badge
          variant={
            liquidacion.estado === "PAGADA"
              ? "default"
              : liquidacion.estado === "CERRADA"
                ? "secondary"
                : "outline"
          }
        >
          {liquidacion.estado === "PAGADA"
            ? "Pagada"
            : liquidacion.estado === "CERRADA"
              ? "Pendiente de pago"
              : liquidacion.estado}
        </Badge>
        {liquidacion.notas && (
          <p className="mt-2 text-sm text-muted-foreground">{liquidacion.notas}</p>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Envíos del período ({envios.length})</h2>
        {envios.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin envíos en este rango</p>
        ) : (
          <ul className="space-y-2">
            {envios.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/cliente/envios/${e.id}`}
                  className="surface-card flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/30"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{e.destinatario}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.direccion}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {ENVIO_ORIGEN_LABELS[e.origen]}
                    </span>
                    <EstadoBadge estado={e.estado} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
