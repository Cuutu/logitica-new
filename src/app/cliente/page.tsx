import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { getClienteDashboardStats } from "@/app/cliente/actions";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import { formatMoney } from "@/lib/liquidaciones/calc";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Plus, Plug, Receipt } from "lucide-react";
import type { EstadoEnvio } from "@/generated/prisma/client";

export default async function ClienteDashboardPage() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const [stats, recientes, cliente, integracionesCount, liquidacionesCerradas] =
    await Promise.all([
      getClienteDashboardStats(clienteId),
      prisma.envio.findMany({
        where: { clienteId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          codigo: true,
          destinatario: true,
          estado: true,
          createdAt: true,
        },
      }),
      prisma.cliente.findUnique({
        where: { id: clienteId },
        select: { nombre: true },
      }),
      prisma.integracion.count({ where: { clienteId, activa: true } }),
      prisma.liquidacionCliente.findMany({
        where: { clienteId, estado: "CERRADA" },
        select: { id: true, total: true, periodoDesde: true },
        orderBy: { periodoDesde: "desc" },
        take: 1,
      }),
    ]);

  const activos =
    stats.PENDIENTE + stats.ASIGNADO + stats.EN_CAMINO + stats.REPROGRAMADO;

  const pendientePago = liquidacionesCerradas.reduce(
    (a, l) => a + Number(l.total),
    0,
  );
  const ultimaLiquidacion = liquidacionesCerradas[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{cliente?.nombre ?? "Mi cuenta"}</h1>
        <p className="text-sm text-muted-foreground">
          {stats.total} envío(s) en total · {activos} activo(s)
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Link
          href="/cliente/nuevo"
          className={cn(buttonVariants(), "min-h-11 justify-start gap-2")}
        >
          <Plus className="size-4 shrink-0" />
          Nuevo envío
        </Link>
        <Link
          href="/cliente/integraciones"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "min-h-11 justify-start gap-2",
          )}
        >
          <Plug className="size-4 shrink-0" />
          {integracionesCount > 0 ? `${integracionesCount} tienda(s)` : "Conectar tienda"}
        </Link>
        <Link
          href="/cliente/facturacion"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "min-h-11 justify-start gap-2 col-span-2 sm:col-span-2",
          )}
        >
          <Receipt className="size-4 shrink-0" />
          {pendientePago > 0
            ? `Pendiente ${formatMoney(pendientePago)}`
            : "Facturación"}
        </Link>
      </div>

      {ultimaLiquidacion && pendientePago > 0 && (
        <Link
          href={`/cliente/facturacion/${ultimaLiquidacion.id}`}
          className="surface-card block p-4 hover:bg-muted/30"
        >
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Liquidación pendiente
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {formatMoney(pendientePago)}
          </p>
          <p className="text-xs text-primary">Ver detalle →</p>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            "PENDIENTE",
            "EN_CAMINO",
            "ENTREGADO",
            "FALLIDO",
          ] as EstadoEnvio[]
        ).map((estado) => (
          <Link
            key={estado}
            href={`/cliente/envios?estado=${estado}`}
            className="surface-card p-4 transition-shadow hover:shadow-md"
          >
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {ESTADO_ENVIO_LABELS[estado]}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{stats[estado]}</p>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recientes</h2>
          <Link
            href="/cliente/envios"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            Ver todos
          </Link>
        </div>
        {recientes.length === 0 ? (
          <div className="surface-muted rounded-xl p-8 text-center text-sm text-muted-foreground">
            Todavía no cargaste envíos.{" "}
            <Link href="/cliente/nuevo" className="font-medium text-primary hover:underline">
              Crear el primero
            </Link>
          </div>
        ) : (
          <ul className="space-y-2">
            {recientes.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/cliente/envios/${e.id}`}
                  className="surface-card flex items-center justify-between gap-3 p-4 hover:bg-muted/30"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.destinatario}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {e.codigo.slice(0, 10)}
                    </p>
                  </div>
                  <EstadoBadge estado={e.estado} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
