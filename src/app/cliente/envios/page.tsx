import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteHistorialFilters } from "@/components/cliente/cliente-historial-filters";
import { ClienteEnviosTable } from "@/components/cliente/cliente-envios-table";
import { ClienteImportActions } from "@/components/cliente/cliente-import-actions";
import { ClienteExportEnviosButton } from "@/components/cliente/cliente-export-button";
import { PaginationNav } from "@/components/ui/pagination-nav";
import { DEFAULT_PAGE_SIZE, paginationMeta, parsePage } from "@/lib/pagination";
import type { EstadoEnvio } from "@/generated/prisma/client";

type PageProps = {
  searchParams: Promise<{ estado?: string; q?: string; page?: string }>;
};

export default async function ClienteEnviosPage({ searchParams }: PageProps) {
  const session = await requireCliente();
  const params = await searchParams;
  const clienteId = session.user.clienteId!;
  const page = parsePage(params.page);

  const where: {
    clienteId: string;
    estado?: EstadoEnvio;
    OR?: Array<{
      destinatario?: { contains: string; mode: "insensitive" };
      direccion?: { contains: string; mode: "insensitive" };
      codigo?: { contains: string; mode: "insensitive" };
    }>;
  } = { clienteId };

  if (params.estado) where.estado = params.estado as EstadoEnvio;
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
      <div>
        <h1 className="text-2xl font-bold">Mis envíos</h1>
        <p className="text-sm text-muted-foreground">{meta.total} envío(s)</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ClienteImportActions />
        <Suspense fallback={null}>
          <ClienteExportEnviosButton />
        </Suspense>
      </div>

      <Suspense fallback={<div className="h-14 animate-pulse rounded-lg bg-muted/60" />}>
        <ClienteHistorialFilters basePath="/cliente/envios" showDateRange={false} />
      </Suspense>

      <ClienteEnviosTable envios={envios} />

      <PaginationNav
        basePath="/cliente/envios"
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
      />
    </div>
  );
}
