import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { formatMoney } from "@/lib/liquidaciones/calc";
import { LiquidacionPdfLink } from "@/components/cliente/liquidacion-pdf-link";
import { Badge } from "@/components/ui/badge";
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
  CERRADA: "Pendiente de pago",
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
    where: { clienteId, estado: { not: "BORRADOR" } },
    orderBy: { periodoDesde: "desc" },
    take: 50,
  });

  const pendiente = liquidaciones
    .filter((l) => l.estado === "CERRADA")
    .reduce((a, l) => a + Number(l.total), 0);
  const pagado = liquidaciones
    .filter((l) => l.estado === "PAGADA")
    .reduce((a, l) => a + Number(l.total), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Facturación</h1>
        <p className="text-sm text-muted-foreground">
          Liquidaciones por entregas realizadas
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Pendiente</p>
          <p className="text-2xl font-bold tabular-nums">{formatMoney(pendiente)}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Pagado</p>
          <p className="text-2xl font-bold tabular-nums text-emerald-600">
            {formatMoney(pagado)}
          </p>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        {liquidaciones.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Todavía no hay liquidaciones emitidas para tu cuenta
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Período</TableHead>
                <TableHead>Entregas</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-[80px]"></TableHead>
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
                      {fmtDate(l.periodoDesde)} – {fmtDate(l.periodoHasta)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {l.entregas}
                    {l.fallidos > 0 && (
                      <span className="text-muted-foreground"> / {l.fallidos} fall.</span>
                    )}
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatMoney(Number(l.total))}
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
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Solo se facturan entregas exitosas. Consultá dudas con tu operador logístico.
      </p>
    </div>
  );
}
