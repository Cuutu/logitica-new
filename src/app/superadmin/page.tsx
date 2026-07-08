import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function dayRange() {
  const d = new Date().toISOString().slice(0, 10);
  return {
    gte: new Date(`${d}T00:00:00`),
    lt: new Date(`${d}T23:59:59.999`),
  };
}

export default async function SuperAdminDashboardPage() {
  await requireSuperAdmin();
  const today = dayRange();

  const [logisticas, enviosHoy, entregadosHoy, activas] = await Promise.all([
    prisma.logistica.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { clientes: true, choferes: true, users: true },
        },
      },
    }),
    prisma.envio.count({ where: { createdAt: today } }),
    prisma.envio.count({
      where: { estado: "ENTREGADO", updatedAt: today },
    }),
    prisma.logistica.count({ where: { activa: true } }),
  ]);

  const ranking = await Promise.all(
    logisticas.map(async (l) => {
      const [envios, entregados] = await Promise.all([
        prisma.envio.count({
          where: { cliente: { logisticaId: l.id }, createdAt: today },
        }),
        prisma.envio.count({
          where: {
            cliente: { logisticaId: l.id },
            estado: "ENTREGADO",
            updatedAt: today,
          },
        }),
      ]);
      return { ...l, envios, entregados };
    }),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard global"
        description="Métricas de todas las logísticas en la plataforma."
      >
        <Link
          href="/superadmin/logisticas/nueva"
          className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Nueva logística
        </Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Logísticas activas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{activas}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Envíos hoy (total)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{enviosHoy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Entregados hoy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{entregadosHoy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Logísticas registradas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{logisticas.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Logísticas — actividad hoy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {ranking.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Todavía no hay logísticas. Creá la primera.
            </p>
          ) : (
            ranking.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div>
                  <Link
                    href={`/superadmin/logisticas/${l.id}`}
                    className="font-medium hover:underline"
                  >
                    {l.nombre}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {l.slug} · {l._count.choferes} choferes · {l._count.clientes}{" "}
                    clientes
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p>{l.envios} envíos hoy</p>
                  <p className="text-muted-foreground">{l.entregados} entregados</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
