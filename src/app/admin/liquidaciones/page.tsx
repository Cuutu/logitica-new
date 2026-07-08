import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { GenerarLiquidacionForm } from "@/components/liquidaciones/generar-liquidacion-form";
import { GenerarLiquidacionClienteForm } from "@/components/liquidaciones/generar-liquidacion-cliente-form";
import { TarifasChoferTable } from "@/components/liquidaciones/tarifas-chofer-table";
import { LiquidacionActions } from "@/components/liquidaciones/liquidacion-actions";
import { LiquidacionClienteActions } from "@/components/liquidaciones/liquidacion-cliente-actions";
import { formatMoney } from "@/lib/liquidaciones/calc";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
} from "@/lib/tenant";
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

export default async function LiquidacionesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const choferScope = choferWhereLogistica(logisticaId);
  const clienteScope = clienteWhereLogistica(logisticaId);

  const [choferes, liquidaciones, clientes, liquidacionesCliente] = await Promise.all([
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
    prisma.cliente.findMany({
      where: clienteScope,
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.liquidacionCliente.findMany({
      where: { cliente: clienteScope },
      include: { cliente: { select: { nombre: true } } },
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
    montoPorRuta: c.tarifa?.montoPorRuta ? Number(c.tarifa.montoPorRuta) : 0,
  }));

  const pendientesPago = liquidaciones.filter((l) => l.estado === "CERRADA");
  const totalPendiente = pendientesPago.reduce(
    (a, l) => a + Number(l.total),
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Liquidaciones"
        description="Tarifas choferes · generar · cerrar · pagar"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Pendiente pago</p>
          <p className="text-2xl font-bold tabular-nums">
            {formatMoney(totalPendiente)}
          </p>
          <p className="text-xs text-muted-foreground">
            {pendientesPago.length} liquidación(es) cerrada(s)
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Choferes activos</p>
          <p className="text-2xl font-bold">{choferes.length}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Con tarifa</p>
          <p className="text-2xl font-bold">
            {choferes.filter((c) => c.tarifa).length}
          </p>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Tarifas por chofer</h2>
          <p className="text-sm text-muted-foreground">
            Monto por entrega exitosa + bonus fijo por ruta del día
          </p>
        </div>
        <AdminWriteOnly>
          <TarifasChoferTable rows={tarifaRows} />
        </AdminWriteOnly>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Generar liquidación chofer</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Suma rutas del período × tarifa configurada
            </p>
          </div>
          <AdminWriteOnly>
            <GenerarLiquidacionForm choferes={choferOptions} />
          </AdminWriteOnly>
        </div>

        <div className="surface-card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Generar liquidación cliente</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Entregas exitosas × tarifa del cliente (visible en portal)
            </p>
          </div>
          <AdminWriteOnly>
            <GenerarLiquidacionClienteForm clientes={clientes} />
          </AdminWriteOnly>
        </div>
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
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Solo cuentan entregas <strong>ENTREGADO</strong>. Fallidos no suman $
        pero aparecen en detalle. Ver rutas en{" "}
        <Link href="/admin/rutas" className="underline">
          Rutas
        </Link>
        .
      </p>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Liquidaciones clientes</h2>
        </div>
        {liquidacionesCliente.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Sin liquidaciones de clientes
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Período</TableHead>
                <TableHead>Entregas</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liquidacionesCliente.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-medium">{l.cliente.nombre}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {fmtDate(l.periodoDesde)} – {fmtDate(l.periodoHasta)}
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
                    <LiquidacionClienteActions id={l.id} estado={l.estado} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
