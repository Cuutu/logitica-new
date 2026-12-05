import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { choferWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { AsignacionReglasPanel } from "@/components/asignacion/asignacion-reglas-panel";
import { AsignarAutomaticoButton } from "@/components/asignacion/asignar-automatico-button";
import { DiaPlanLinks } from "@/components/asignacion/dia-plan-toggle";
import {
  diaPlanEtiqueta,
  diaPlanFrase,
  hrefConDia,
  parseDiaPlan,
} from "@/lib/asignacion/dia-plan";

type PageProps = {
  searchParams: Promise<{ dia?: string }>;
};

const ASIGNACION_PATH = "/admin/asignacion";

export default async function AdminAsignacionPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { dia: diaParam } = await searchParams;
  const now = new Date();
  /** Día para el que se asignan los pendientes (?dia=manana). */
  const dia = parseDiaPlan(diaParam);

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
      <section className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">Asignar envíos pendientes</p>
          <p className="text-xs text-muted-foreground">
            Se suman a la ruta de {diaPlanFrase(dia, now)} de cada chofer según
            sus territorios.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DiaPlanLinks
            dia={dia}
            hrefs={{
              hoy: hrefConDia(ASIGNACION_PATH, "hoy"),
              manana: hrefConDia(ASIGNACION_PATH, "manana"),
            }}
            labels={{
              hoy: diaPlanEtiqueta("hoy", now),
              manana: diaPlanEtiqueta("manana", now),
            }}
          />
          <AsignarAutomaticoButton
            key={dia}
            defaultDia={dia}
            variant="default"
            label="Asignar pendientes"
          />
        </div>
      </section>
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
