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

function fmtCompact(d: Date, withYear = false) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "2-digit" as const } : {}),
  })
    .format(d)
    .replace(/\s*de\s*/gi, " ")
    .replace(/\./g, "")
    .trim();
}

function fmtPeriodo(desde: Date, hasta: Date) {
  const crossYear = desde.getFullYear() !== hasta.getFullYear();
  return `${fmtCompact(desde, crossYear)} – ${fmtCompact(hasta, crossYear)}`;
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
        <div className="border-b px-3 py-2">
          <h2 className="text-sm font-semibold">Historial</h2>
        </div>
        {liquidaciones.length === 0 ? (
          <p className="p-4 text-center text-sm text-muted-foreground">
            Sin liquidaciones todavía
          </p>
        ) : (
          <ul className="divide-y">
            {liquidaciones.map((l) => (
              <li
                key={l.id}
                className="flex items-center gap-2 px-3 py-2.5 sm:gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-medium">
                      {l.chofer.user.nombre}
                    </span>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatMoney(Number(l.total))}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {fmtPeriodo(l.periodoDesde, l.periodoHasta)}
                    <span className="mx-1 opacity-40">·</span>
                    {l.rutas} ruta{l.rutas === 1 ? "" : "s"}
                    <span className="mx-1 opacity-40">·</span>
                    {l.entregas} ent.
                    {l.fallidos > 0 ? ` · ${l.fallidos} fall.` : ""}
                  </p>
                </div>
                <div className="shrink-0">
                  <LiquidacionActions id={l.id} estado={l.estado} />
                </div>
              </li>
            ))}
          </ul>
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
