import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteHistorialFilters } from "@/components/cliente/cliente-historial-filters";
import { ClienteEnviosTable } from "@/components/cliente/cliente-envios-table";
import { PageHeader } from "@/components/admin/page-header";
import { PaginationNav } from "@/components/ui/pagination-nav";
import { DEFAULT_PAGE_SIZE, paginationMeta, parsePage } from "@/lib/pagination";
import type { EstadoEnvio } from "@/generated/prisma/client";

type PageProps = {
  searchParams: Promise<{
    estado?: string;
    q?: string;
    desde?: string;
    hasta?: string;
    page?: string;
  }>;
};

export default async function ClienteHistorialPage({ searchParams }: PageProps) {
  const session = await requireCliente();
  const params = await searchParams;
  const clienteId = session.user.clienteId!;
  const page = parsePage(params.page);

  const where: {
    clienteId: string;
    estado?: EstadoEnvio;
    createdAt?: { gte?: Date; lte?: Date };
    OR?: Array<{
      destinatario?: { contains: string; mode: "insensitive" };
      direccion?: { contains: string; mode: "insensitive" };
      codigo?: { contains: string; mode: "insensitive" };
    }>;
  } = { clienteId };

  if (params.estado) where.estado = params.estado as EstadoEnvio;
  if (params.desde || params.hasta) {
    where.createdAt = {};
    if (params.desde) {
      where.createdAt.gte = new Date(`${params.desde}T00:00:00`);
    }
    if (params.hasta) {
      where.createdAt.lte = new Date(`${params.hasta}T23:59:59.999`);
    }
  }
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { destinatario: { contains: q, mode: "insensitive" } },
      { direccion: { contains: q, mode: "insensitive" } },
      { codigo: { contains: q, mode: "insensitive" } },
    ];
  }

  const total = await prisma.envio.count({ where });
  const meta = paginationMeta(total, page, DEFAULT_PAGE_SIZE);

  const envios = await prisma.envio.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: meta.skip,
    take: DEFAULT_PAGE_SIZE,
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      direccion: true,
      telefono: true,
      estado: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Historial"
        description="Todos tus envíos con filtros por fecha y estado"
      />

      <Suspense
        fallback={
          <div className="h-14 animate-pulse rounded-2xl bg-muted/60" />
        }
      >
        <ClienteHistorialFilters basePath="/cliente/historial" />
      </Suspense>

      <ClienteEnviosTable envios={envios} />

      <PaginationNav
        basePath="/cliente/historial"
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
      />
    </div>
  );
}
