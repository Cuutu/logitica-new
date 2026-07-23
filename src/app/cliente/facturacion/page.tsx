import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { formatMoney } from "@/lib/liquidaciones/calc";
import {
  saldoPendiente,
  totalACobrar,
} from "@/lib/liquidaciones/cliente-liquidacion-utils";
import { LiquidacionPdfLink } from "@/components/cliente/liquidacion-pdf-link";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { EstadoLiquidacion } from "@/generated/prisma/client";

const ESTADO_LABELS: Record<EstadoLiquidacion, string> = {
  BORRADOR: "Borrador",
  CERRADA: "Pendiente",
  PAGADA: "Pagada",
};

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function ClienteFacturacionPage() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const liquidaciones = await prisma.liquidacionCliente.findMany({
    where: {
      clienteId,
      estado: { not: "BORRADOR" },
      consolidadaEnId: null,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const pendiente = liquidaciones.reduce((a, l) => a + saldoPendiente(l), 0);
  const pagado = liquidaciones.reduce((a, l) => a + Number(l.montoPagado), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Facturación"
        description="Liquidaciones por entregas realizadas"
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="surface-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Pendiente
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">
            {formatMoney(pendiente)}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Pagado
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-primary">
            {formatMoney(pagado)}
          </p>
        </div>
      </div>

      {liquidaciones.length === 0 ? (
        <div className="surface-card px-5 py-10 text-center text-sm text-muted-foreground">
          Todavía no hay liquidaciones emitidas.
        </div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {liquidaciones.map((l) => (
              <li key={l.id} className="surface-card overflow-hidden">
                <Link
                  href={`/cliente/facturacion/${l.id}`}
                  className="flex items-center gap-3 p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          l.estado === "PAGADA"
                            ? "default"
                            : l.estado === "CERRADA"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {ESTADO_LABELS[l.estado]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {l.entregas} entrega{l.entregas === 1 ? "" : "s"}
                        {l.fallidos > 0 ? ` · ${l.fallidos} fall.` : ""}
                      </span>
                    </div>
                    <p className="text-sm font-medium">
                      {fmtDate(l.createdAt)}
                    </p>
                    <p className="text-lg font-bold tabular-nums">
                      {formatMoney(totalACobrar(l))}
                      {saldoPendiente(l) > 0 && saldoPendiente(l) < totalACobrar(l) ? (
                        <span className="ml-1 text-sm font-normal text-muted-foreground">
                          (pend. {formatMoney(saldoPendiente(l))})
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
                <div className="border-t px-4 py-2">
                  <LiquidacionPdfLink id={l.id} />
                </div>
              </li>
            ))}
          </ul>

          <div className="surface-card hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Entregas</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {liquidaciones.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-sm">
                      <Link
                        href={`/cliente/facturacion/${l.id}`}
                        className="font-medium hover:underline"
                      >
                        {fmtDate(l.createdAt)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {l.entregas}
                      {l.fallidos > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          / {l.fallidos} fall.
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatMoney(totalACobrar(l))}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          l.estado === "PAGADA"
                            ? "default"
                            : l.estado === "CERRADA"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {ESTADO_LABELS[l.estado]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <LiquidacionPdfLink id={l.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Solo se facturan entregas exitosas. Consultá dudas con tu operador
        logístico.
      </p>
    </div>
  );
}
