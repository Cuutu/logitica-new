import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { choferWhereLogistica } from "@/lib/tenant";
import { NuevoChoferSheet } from "@/components/choferes/nuevo-chofer-sheet";
import { PageHeader } from "@/components/admin/page-header";
import { ChoferesList } from "@/components/choferes/choferes-list";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { InvitacionesPendientes } from "@/components/choferes/invitaciones-pendientes";
import { listChoferInvitacionesPendientes } from "@/lib/chofer-invitacion";

export default async function AdminChoferesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  // Los links de invitación solo viajan al cliente si quien mira puede gestionarlos.
  const canWrite = session.user.rol === "ADMIN";

  const [choferes, invitaciones] = await Promise.all([
    prisma.chofer.findMany({
      where: choferWhereLogistica(logisticaId),
      include: {
        user: { select: { nombre: true, email: true, rol: true } },
        _count: { select: { rutas: true } },
      },
      orderBy: { user: { nombre: "asc" } },
    }),
    listChoferInvitacionesPendientes(logisticaId),
  ]);

  const items = choferes.map((c) => ({
    id: c.id,
    telefono: c.telefono,
    activo: c.activo,
    ubicacionHabilitada: c.ubicacionHabilitada,
    user: c.user,
    rutasCount: c._count.rutas,
  }));

  return (
    <div className="min-w-0 space-y-4 overflow-x-hidden md:space-y-6">
      <PageHeader
        title="Choferes"
        description={
          choferes.length === 0
            ? "Repartidores de la logística"
            : `${choferes.length} chofer${choferes.length === 1 ? "" : "es"} registrado${choferes.length === 1 ? "" : "s"}`
        }
      >
        <AdminWriteOnly>
          <NuevoChoferSheet
            trigger="+ Nuevo chofer"
            triggerClassName="h-11 min-h-11 w-full rounded-[11px] bg-primary/80 px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto"
          />
        </AdminWriteOnly>
      </PageHeader>

      <InvitacionesPendientes
        logisticaNombre={session.user.logisticaNombre}
        invitaciones={invitaciones.map((inv) => ({
          id: inv.id,
          nombre: inv.nombre,
          telefono: inv.telefono,
          expiresAt: inv.expiresAt.toISOString(),
          url: canWrite ? inv.url : null,
        }))}
      />

      <ChoferesList choferes={items} />
    </div>
  );
}
