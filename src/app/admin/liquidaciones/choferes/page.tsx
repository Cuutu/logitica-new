import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { GenerarLiquidacionForm } from "@/components/liquidaciones/generar-liquidacion-form";
import { TarifasChoferTable } from "@/components/liquidaciones/tarifas-chofer-table";
import { LiquidacionActions } from "@/components/liquidaciones/liquidacion-actions";
import { formatMoney } from "@/lib/liquidaciones/calc";
import { choferWhereLogistica } from "@/lib/tenant";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function LiquidacionesChoferesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const choferScope = choferWhereLogistica(logisticaId);

  const [choferes, liquidaciones] = await Promise.all([
    prisma.chofer.findMany({
      where: { activo: true, ...choferScope },
      include: { user: { select: { nombre: true } }, tarifa: true },
      orderBy: { user: { nombre: "asc" } },
    }),
    prisma.liquidacion.findMany({
      where: { chofer: choferScope },
      include: {
        chofer: { include: { user: { select: { nombre: true } } } },
        lineas: {
          include: { ruta: { select: { fecha: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const choferOptions = choferes.map((c) => ({
    id: c.id,
    nombre: c.user.nombre,
  }));

  const tarifaRows = choferes.map((c) => ({
    choferId: c.id,
    nombre: c.user.nombre,
    montoPorEntrega: c.tarifa ? Number(c.tarifa.montoPorEntrega) : 0,
    montoPorColecta: c.tarifa?.montoPorColecta
      ? Number(c.tarifa.montoPorColecta)
      : 0,
  }));

  const pendientesPago = liquidaciones.filter((l) => l.estado === "CERRADA");
  const totalPendiente = pendientesPago.reduce(
    (a, l) => a + Number(l.total),
    0,
  );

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
          title="Choferes — pagar"
          description="Lo que le debés a cada chofer por entregas y colectas."
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Por pagar</p>
          <p className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatMoney(totalPendiente)}
          </p>
          <p className="text-xs text-muted-foreground">
            {pendientesPago.length} cerrada(s) sin pagar
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">
            Choferes activos
          </p>
          <p className="text-2xl font-bold">{choferes.length}</p>
        </div>
      </div>

      <AdminWriteOnly>
        <TarifasChoferTable rows={tarifaRows} />
      </AdminWriteOnly>

      <div className="surface-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Generar liquidación</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Suma rutas del período × tarifa configurada
          </p>
        </div>
        <AdminWriteOnly>
          <GenerarLiquidacionForm choferes={choferOptions} />
        </AdminWriteOnly>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Historial</h2>
        </div>
        {liquidaciones.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Sin liquidaciones todavía
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chofer</TableHead>
                  <TableHead>Período</TableHead>
                  <TableHead>Rutas</TableHead>
                  <TableHead>Entregas</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {liquidaciones.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">
                      {l.chofer.user.nombre}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {fmtDate(l.periodoDesde)} – {fmtDate(l.periodoHasta)}
                    </TableCell>
                    <TableCell>{l.rutas}</TableCell>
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
                      {formatMoney(Number(l.total))}
                    </TableCell>
                    <TableCell>
                      <LiquidacionActions id={l.id} estado={l.estado} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Solo cuentan entregas <strong>ENTREGADO</strong>. Cada ruta suma 1
        colecta. Fallidos no suman $ pero aparecen en detalle. Ver{" "}
        <Link href="/admin/rutas" className="underline">
          Rutas
        </Link>
        .
      </p>
    </div>
  );
}
