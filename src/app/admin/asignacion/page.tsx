import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { choferWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { AsignacionReglasPanel } from "@/components/asignacion/asignacion-reglas-panel";

export default async function AdminAsignacionPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const [reglas, choferes] = await Promise.all([
    prisma.asignacionRegla.findMany({
      where: { logisticaId },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        chofer: {
          select: {
            id: true,
            activo: true,
            user: { select: { nombre: true } },
          },
        },
        miembros: {
          include: {
            chofer: {
              select: {
                id: true,
                user: { select: { nombre: true } },
              },
            },
          },
        },
      },
    }),
    prisma.chofer.findMany({
      where: { ...choferWhereLogistica(logisticaId), activo: true },
      orderBy: { user: { nombre: "asc" } },
      select: {
        id: true,
        user: { select: { nombre: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Asignación automática"
        description="Dibujá territorios. Podés poner varios choferes en uno: si se pisan, gana el de menos carga."
      />
      <AsignacionReglasPanel
        reglas={reglas.map((r) => {
          const miembros =
            r.miembros.length > 0
              ? r.miembros.map((m) => ({
                  id: m.chofer.id,
                  nombre: m.chofer.user.nombre,
                }))
              : [
                  {
                    id: r.choferId,
                    nombre: r.chofer.user.nombre,
                  },
                ];
          return {
            id: r.id,
            nombre: r.nombre,
            choferId: r.choferId,
            choferNombre: miembros.map((m) => m.nombre).join(", "),
            choferes: miembros,
            color: r.color,
            polygon: r.polygon,
            activo: r.activo,
          };
        })}
        choferes={choferes.map((c) => ({
          id: c.id,
          nombre: c.user.nombre,
        }))}
      />
    </div>
  );
}
