import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";

export default async function LogisticasListPage() {
  await requireSuperAdmin();

  const logisticas = await prisma.logistica.findMany({
    orderBy: { nombre: "asc" },
    include: {
      _count: { select: { choferes: true, clientes: true, users: true } },
      users: {
        where: { rol: "ADMIN" },
        select: { email: true, nombre: true, activo: true },
        take: 1,
      },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Logísticas" description="Operadores en la plataforma.">
        <Link
          href="/superadmin/logisticas/nueva"
          className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Nueva logística
        </Link>
      </PageHeader>

      <div className="space-y-3">
        {logisticas.map((l) => (
          <Link
            key={l.id}
            href={`/superadmin/logisticas/${l.id}`}
            className="block rounded-lg border bg-background p-4 transition-colors hover:bg-muted/50"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{l.nombre}</span>
                  <Badge variant={l.activa ? "default" : "secondary"}>
                    {l.activa ? "Activa" : "Inactiva"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{l.slug}</p>
                {l.users[0] && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Admin: {l.users[0].email}
                  </p>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {l._count.choferes} choferes · {l._count.clientes} clientes
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
