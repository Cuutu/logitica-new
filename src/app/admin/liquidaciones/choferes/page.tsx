import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import {
  ChoferesPagarView,
  type ChoferLiquidacionListItem,
} from "@/components/liquidaciones/choferes-pagar-view";
import { getChoferesTrabajoSinLiquidar } from "@/lib/liquidaciones/chofer-saldo";
import { parseGastosExtrasJson } from "@/lib/liquidaciones/calc";
import { choferWhereLogistica } from "@/lib/tenant";
import { dateKeyAr } from "@/lib/timezone-ar";

export default async function LiquidacionesChoferesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const choferScope = choferWhereLogistica(logisticaId);

  const [choferes, liquidaciones, trabajo] = await Promise.all([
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
      take: 80,
    }),
    getChoferesTrabajoSinLiquidar(logisticaId),
  ]);

  const tarifas = choferes.map((c) => ({
    choferId: c.id,
    nombre: c.user.nombre,
    montoPorEntrega: c.tarifa ? Number(c.tarifa.montoPorEntrega) : 0,
    montoPorColecta: c.tarifa?.montoPorColecta
      ? Number(c.tarifa.montoPorColecta)
      : 0,
  }));

  const mapLiq = (l: (typeof liquidaciones)[number]): ChoferLiquidacionListItem => ({
    id: l.id,
    choferNombre: l.chofer.user.nombre,
    estado: l.estado,
    total: Number(l.total),
    entregas: l.entregas,
    fallidos: l.fallidos,
    rutas: l.rutas,
    colectas: l.colectas,
    gastosExtras: parseGastosExtrasJson(l.gastosExtras),
    periodoDesde: dateKeyAr(l.periodoDesde),
    periodoHasta: dateKeyAr(l.periodoHasta),
    pagadaAt: l.pagadaAt ? dateKeyAr(l.pagadaAt) : null,
    createdAt: dateKeyAr(l.createdAt),
    lineas: l.lineas.map((linea) => ({
      fecha: dateKeyAr(linea.ruta.fecha),
      entregas: linea.entregas,
      fallidos: linea.fallidos,
      monto: Number(linea.monto),
    })),
  });

  const pendientes = liquidaciones
    .filter((l) => l.estado === "BORRADOR" || l.estado === "CERRADA")
    .map(mapLiq);

  const historial = liquidaciones
    .filter((l) => l.estado === "PAGADA")
    .map(mapLiq);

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
          title="Choferes — pagar"
          description="Lo que les debés a tus choferes por entregas y colectas."
        />
      </div>

      <ChoferesPagarView
        choferesActivos={choferes.length}
        trabajo={trabajo}
        pendientes={pendientes}
        historial={historial}
        tarifas={tarifas}
      />

      <p className="text-xs leading-relaxed text-muted-foreground">
        Solo cuentan entregas <strong>ENTREGADO</strong>. Las colectas las
        carga la logística al generar la liquidación. Fallidos no suman $ pero
        aparecen en el detalle. Ver{" "}
        <Link href="/admin/rutas" className="underline">
          Rutas
        </Link>
        .
      </p>
    </div>
  );
}
