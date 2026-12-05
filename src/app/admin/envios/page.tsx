import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { EnviosFilters } from "@/components/envios/envios-filters";
import { EnviosTable, type EnvioRow } from "@/components/envios/envios-table";
import { EnviosHeaderActions } from "@/components/envios/envios-header-actions";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import { ExportarCsvButton } from "@/components/envios/exportar-csv-button";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCards } from "@/components/admin/kpi-cards";
import { PaginationNav } from "@/components/ui/pagination-nav";
import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { choferWhereLogistica, envioWhereLogistica } from "@/lib/tenant";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { paginationMeta, pinnedPageWindow } from "@/lib/pagination";
import { choferAnteriorDeEnvio } from "@/lib/asignacion/reprogramar";
import {
  ENVIOS_BASE_PATH,
  ENVIOS_PAGE_SIZE,
  buildEnviosWhere,
  enviosFiltersToSearchParams,
  hasActiveEnviosFilters,
  parseEnviosFilters,
  type RawSearchParams,
} from "@/app/admin/envios/filtros";

type PageProps = {
  searchParams: Promise<RawSearchParams>;
};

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

const envioListSelect = {
  id: true,
  destinatario: true,
  direccion: true,
  barrio: true,
  localidad: true,
  estado: true,
  createdAt: true,
  tipoOrigen: true,
  alertaOperativa: true,
  lat: true,
  lng: true,
  externalId: true,
  externalOrderNumber: true,
  cliente: { select: { nombre: true, systemKey: true } },
  zona: { select: { nombre: true } },
  ruta: {
    select: {
      choferId: true,
      chofer: { select: { user: { select: { nombre: true } } } },
    },
  },
  // Chofer anterior de un REPROGRAMADO (ya sin ruta): última parada histórica.
  rutaParadas: {
    orderBy: { assignedAt: "desc" },
    take: 1,
    select: {
      ruta: {
        select: {
          choferId: true,
          chofer: { select: { user: { select: { nombre: true } } } },
        },
      },
    },
  },
} satisfies Prisma.EnvioSelect;

const listOrder = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.EnvioOrderByWithRelationInput[];

export default async function AdminEnviosPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const filters = parseEnviosFilters(await searchParams);
  const where = buildEnviosWhere(filters, logisticaId);

  // No asignados (PENDIENTE) siempre arriba; dentro de cada grupo, más
  // recientes primero. Se pagina como [pendientes..., resto...].
  const wherePendientes: Prisma.EnvioWhereInput = {
    AND: [where, { estado: "PENDIENTE" }],
  };
  const whereResto: Prisma.EnvioWhereInput = {
    AND: [where, { estado: { not: "PENDIENTE" } }],
  };

  const [total, pendientesCount, clientes, counts, zonas, choferes] =
    await Promise.all([
      prisma.envio.count({ where }),
      filters.estado
        ? Promise.resolve(null)
        : prisma.envio.count({ where: wherePendientes }),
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

  const pinnedTotal =
    pendientesCount ?? (filters.estado === "PENDIENTE" ? total : 0);
  const meta = paginationMeta(total, filters.page, ENVIOS_PAGE_SIZE);
  const win = pinnedPageWindow(pinnedTotal, meta.skip, meta.pageSize);

  const [pendientes, resto] = await Promise.all([
    win.pinnedTake > 0
      ? prisma.envio.findMany({
          where: wherePendientes,
          select: envioListSelect,
          orderBy: listOrder,
          skip: win.pinnedSkip,
          take: win.pinnedTake,
        })
      : Promise.resolve([]),
    win.restTake > 0
      ? prisma.envio.findMany({
          where: whereResto,
          select: envioListSelect,
          orderBy: listOrder,
          skip: win.restSkip,
          take: win.restTake,
        })
      : Promise.resolve([]),
  ]);

  const envios: EnvioRow[] = [...pendientes, ...resto].map(
    ({ rutaParadas, ...e }) => {
      const anterior =
        e.estado === "FALLIDO" || e.estado === "REPROGRAMADO"
          ? choferAnteriorDeEnvio({ ruta: e.ruta, rutaParadas })
          : null;
      return { ...e, choferAnterior: anterior };
    },
  );

  const { formatChoferOptionLabel } = await import("@/lib/chofer-label");
  const choferesOptions = choferes.map((c) => ({
    id: c.id,
    nombre: formatChoferOptionLabel(c.user.nombre, c.user.rol),
  }));

  // Query canónico de este listado: se usa para "← Volver" desde el detalle
  // y para resetear la selección al cambiar de página/filtros.
  const listQuery = enviosFiltersToSearchParams({
    ...filters,
    page: meta.page,
  }).toString();
  const filtrado = hasActiveEnviosFilters(filters);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Envíos"
        description={
          total === 0
            ? "Sin resultados"
            : `${total} envío${total === 1 ? "" : "s"}${filtrado ? " con estos filtros" : ""}${
                meta.totalPages > 1
                  ? ` · mostrando ${meta.skip + 1}–${meta.skip + envios.length}`
                  : ""
              }`
        }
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
        <KpiCards
          counts={counts}
          activeEstado={
            filters.estado && filters.estado !== "POR_ASIGNAR"
              ? filters.estado
              : undefined
          }
        />
      </div>

      <div className="sticky top-[57px] z-20 -mx-4 space-y-3 bg-background/95 px-4 py-3 backdrop-blur md:top-[57px] md:-mx-0 md:space-y-0 md:rounded-xl md:border md:px-4 md:shadow-sm">
        <Suspense
          fallback={
            <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
          }
        >
          <EnviosFilters
            clientes={clientes}
            choferes={choferesOptions}
            zonas={zonas}
          />
        </Suspense>
        <div className="md:hidden">
          <AsignarAutomaticoButton className="w-full" size="default" />
        </div>
      </div>

      <EnviosTable
        key={listQuery}
        envios={envios}
        choferes={choferesOptions}
        listQuery={listQuery}
        filtrado={filtrado}
      />

      <Suspense fallback={null}>
        <PaginationNav
          basePath={ENVIOS_BASE_PATH}
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
        />
      </Suspense>

      <div className="flex justify-center border-t border-border/60 pt-6 md:justify-end">
        <ExportarCsvButton
          query={enviosFiltersToSearchParams({ ...filters, page: 1 }).toString()}
          filtrado={filtrado}
        />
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
