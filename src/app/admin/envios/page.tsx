import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { EnviosFilters } from "@/components/envios/envios-filters";
import { EnviosTable } from "@/components/envios/envios-table";
import { EnviosHeaderActions } from "@/components/envios/envios-header-actions";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import { ExportarCsvButton } from "@/components/envios/exportar-csv-button";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCards } from "@/components/admin/kpi-cards";
import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import type { EnviosFilters as Filters } from "@/app/admin/envios/actions";
import {
  clienteWhereLogistica,
  choferWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { dayRangeAr } from "@/lib/timezone-ar";

type PageProps = {
  searchParams: Promise<{
    estado?: string;
    clienteId?: string;
    fecha?: string;
    q?: string;
  }>;
};

function buildWhere(filters: Filters, logisticaId: string): Prisma.EnvioWhereInput {
  const where: Prisma.EnvioWhereInput = { ...envioWhereLogistica(logisticaId) };

  if (filters.estado) where.estado = filters.estado;
  if (filters.clienteId) where.clienteId = filters.clienteId;

  if (filters.fecha && /^\d{4}-\d{2}-\d{2}$/.test(filters.fecha)) {
    where.createdAt = dayRangeAr(filters.fecha);
  }

  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { destinatario: { contains: q, mode: "insensitive" } },
      { direccion: { contains: q, mode: "insensitive" } },
      { codigo: { contains: q, mode: "insensitive" } },
      { telefono: { contains: q, mode: "insensitive" } },
    ];
  }

  return where;
}

async function getEstadoCounts(logisticaId: string) {
  const scope = envioWhereLogistica(logisticaId);
  const [groups, entregadosHoy] = await Promise.all([
    prisma.envio.groupBy({
      by: ["estado"],
      where: scope,
      _count: { _all: true },
    }),
    prisma.envio.count({
      where: {
        ...scope,
        estado: "ENTREGADO",
        updatedAt: todayRange(),
      },
    }),
  ]);

  const counts = {
    PENDIENTE: 0,
    ASIGNADO: 0,
    EN_CAMINO: 0,
    ENTREGADO: 0,
    FALLIDO: 0,
    REPROGRAMADO: 0,
    CANCELADO: 0,
  } satisfies Record<EstadoEnvio, number>;

  for (const g of groups) {
    counts[g.estado] = g._count._all;
  }
  counts.ENTREGADO = entregadosHoy;
  return counts;
}

export default async function AdminEnviosPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const params = await searchParams;

  const filters: Filters = {
    estado: params.estado as EstadoEnvio | undefined,
    clienteId: params.clienteId,
    fecha: params.fecha,
    q: params.q,
  };

  const [enviosRaw, clientes, counts, zonas, choferes] = await Promise.all([
    prisma.envio.findMany({
      where: buildWhere(filters, logisticaId),
      include: {
        cliente: { select: { nombre: true, systemKey: true } },
        zona: { select: { nombre: true } },
        ruta: {
          select: {
            choferId: true,
            chofer: { select: { user: { select: { nombre: true } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.cliente.findMany({
      where: { logisticaId, systemKey: null },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    getEstadoCounts(logisticaId),
    prisma.zona.findMany({
      where: { logisticaId, activo: true },
      orderBy: { orden: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.chofer.findMany({
      where: { ...choferWhereLogistica(logisticaId), activo: true },
      orderBy: { user: { nombre: "asc" } },
      select: {
        id: true,
        user: { select: { nombre: true, rol: true } },
      },
    }),
  ]);

  // No asignados (PENDIENTE) siempre arriba; dentro de cada grupo, más recientes primero.
  const envios = [...enviosRaw].sort((a, b) => {
    const aTop = a.estado === "PENDIENTE" ? 0 : 1;
    const bTop = b.estado === "PENDIENTE" ? 0 : 1;
    if (aTop !== bTop) return aTop - bTop;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const { formatChoferOptionLabel } = await import("@/lib/chofer-label");
  const choferesOptions = choferes.map((c) => ({
    id: c.id,
    nombre: formatChoferOptionLabel(c.user.nombre, c.user.rol),
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Envíos"
        description={`${envios.length} resultado(s) en el listado`}
        actionsAlign="title"
      >
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden md:block">
            <AsignarAutomaticoButton />
          </div>
          <EnviosHeaderActions clientes={clientes} zonas={zonas} />
        </div>
      </PageHeader>

      <div className="hidden md:block">
        <KpiCards counts={counts} activeEstado={filters.estado} />
      </div>

      <div className="sticky top-[57px] z-20 -mx-4 space-y-3 bg-background/95 px-4 py-3 backdrop-blur md:top-[57px] md:-mx-0 md:space-y-0 md:rounded-xl md:border md:px-4 md:shadow-sm">
        <Suspense
          fallback={
            <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
          }
        >
          <EnviosFilters clientes={clientes} />
        </Suspense>
        <div className="md:hidden">
          <AsignarAutomaticoButton className="w-full" size="default" />
        </div>
      </div>

      <EnviosTable envios={envios} choferes={choferesOptions} />

      <div className="flex justify-center border-t border-border/60 pt-6 md:justify-end">
        <ExportarCsvButton />
      </div>

      {clientes.length === 0 && (
        <p className="text-center text-sm text-muted-foreground">
          Sin clientes.{" "}
          <Link href="/admin/clientes" className="font-medium text-primary hover:underline">
            Crear cliente
          </Link>{" "}
          antes de cargar envíos.
        </p>
      )}
    </div>
  );
}
