import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { EnviosFilters } from "@/components/envios/envios-filters";
import { EnviosTable } from "@/components/envios/envios-table";
import { EnviosHeaderActions } from "@/components/envios/envios-header-actions";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCards } from "@/components/admin/kpi-cards";
import type { EstadoEnvio } from "@/generated/prisma/client";
import type { EnviosFilters as Filters } from "@/app/admin/envios/actions";

type PageProps = {
  searchParams: Promise<{
    estado?: string;
    clienteId?: string;
    fecha?: string;
    q?: string;
  }>;
};

function buildWhere(filters: Filters) {
  const where: {
    estado?: EstadoEnvio;
    clienteId?: string;
    createdAt?: { gte: Date; lt: Date };
    OR?: Array<{
      destinatario?: { contains: string; mode: "insensitive" };
      direccion?: { contains: string; mode: "insensitive" };
      codigo?: { contains: string; mode: "insensitive" };
      telefono?: { contains: string; mode: "insensitive" };
    }>;
  } = {};

  if (filters.estado) where.estado = filters.estado;
  if (filters.clienteId) where.clienteId = filters.clienteId;

  if (filters.fecha) {
    const start = new Date(`${filters.fecha}T00:00:00`);
    const end = new Date(`${filters.fecha}T23:59:59.999`);
    where.createdAt = { gte: start, lt: end };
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

async function getEstadoCounts() {
  const groups = await prisma.envio.groupBy({
    by: ["estado"],
    _count: { _all: true },
  });

  const counts = {
    PENDIENTE: 0,
    ASIGNADO: 0,
    EN_CAMINO: 0,
    ENTREGADO: 0,
    FALLIDO: 0,
    REPROGRAMADO: 0,
  } satisfies Record<EstadoEnvio, number>;

  for (const g of groups) {
    counts[g.estado] = g._count._all;
  }
  return counts;
}

export default async function AdminEnviosPage({ searchParams }: PageProps) {
  await requireAdmin();
  const params = await searchParams;

  const filters: Filters = {
    estado: params.estado as EstadoEnvio | undefined,
    clienteId: params.clienteId,
    fecha: params.fecha,
    q: params.q,
  };

  const [envios, clientes, counts] = await Promise.all([
    prisma.envio.findMany({
      where: buildWhere(filters),
      include: { cliente: { select: { nombre: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.cliente.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    getEstadoCounts(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Envíos"
        description={`${envios.length} resultado(s) en el listado`}
      >
        <EnviosHeaderActions clientes={clientes} />
      </PageHeader>

      <KpiCards counts={counts} activeEstado={filters.estado} />

      <div className="sticky top-[57px] z-20 -mx-4 bg-background/95 px-4 py-3 backdrop-blur md:top-[57px] md:-mx-0 md:rounded-xl md:border md:px-4 md:shadow-sm">
        <Suspense
          fallback={
            <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
          }
        >
          <EnviosFilters clientes={clientes} />
        </Suspense>
      </div>

      <EnviosTable envios={envios} />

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
