import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteHistorialFilters } from "@/components/cliente/cliente-historial-filters";
import { ClienteEnviosTable } from "@/components/cliente/cliente-envios-table";
import { ClienteImportActions } from "@/components/cliente/cliente-import-actions";
import { ClienteExportEnviosButton } from "@/components/cliente/cliente-export-button";
import { PageHeader } from "@/components/admin/page-header";
import { PaginationNav } from "@/components/ui/pagination-nav";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE, paginationMeta, parsePage } from "@/lib/pagination";
import { Plus } from "lucide-react";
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
      <PageHeader
        title="Mis envíos"
        description={`${meta.total} envío${meta.total === 1 ? "" : "s"}`}
      >
        <Link
          href="/cliente/nuevo"
          className={cn(buttonVariants(), "min-h-11")}
        >
          <Plus className="size-4" />
          Nuevo
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ClienteImportActions />
        <Suspense fallback={null}>
          <ClienteExportEnviosButton />
        </Suspense>
      </div>

      <Suspense
        fallback={
          <div className="h-14 animate-pulse rounded-2xl bg-muted/60" />
        }
      >
        <ClienteHistorialFilters
          basePath="/cliente/envios"
          showDateRange={false}
        />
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
