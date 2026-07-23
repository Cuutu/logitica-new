import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { choferWhereLogistica } from "@/lib/tenant";
import { NuevoChoferSheet } from "@/components/choferes/nuevo-chofer-sheet";
import { PageHeader } from "@/components/admin/page-header";
import { ChoferesList } from "@/components/choferes/choferes-list";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

export default async function AdminChoferesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const choferes = await prisma.chofer.findMany({
    where: choferWhereLogistica(logisticaId),
    include: {
      user: { select: { nombre: true, email: true } },
      _count: { select: { rutas: true } },
    },
    orderBy: { user: { nombre: "asc" } },
  });

  const items = choferes.map((c) => ({
    id: c.id,
    telefono: c.telefono,
    activo: c.activo,
    user: c.user,
    rutasCount: c._count.rutas,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Choferes"
        description={`${choferes.length} registrados`}
        actionsAlign="title"
      >
        <AdminWriteOnly>
          <NuevoChoferSheet />
        </AdminWriteOnly>
      </PageHeader>

      <ChoferesList choferes={items} />
    </div>
  );
}
