import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { envioWhereLogistica } from "@/lib/tenant";
import { MapaDiaLayout } from "@/components/mapas/mapa-dia-layout";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import type { MapPoint } from "@/lib/map-utils";
import { PageHeader } from "@/components/admin/page-header";

type PageProps = {
  searchParams: Promise<{ fecha?: string }>;
};

function dayRange(fecha?: string) {
  const d = fecha ?? new Date().toISOString().slice(0, 10);
  return {
    gte: new Date(`${d}T00:00:00`),
    lt: new Date(`${d}T23:59:59.999`),
  };
}

export default async function AdminMapaPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { fecha } = await searchParams;
  const selectedDate = fecha ?? new Date().toISOString().slice(0, 10);
  const range = dayRange(selectedDate);

  let envios = await prisma.envio.findMany({
    where: {
      ...envioWhereLogistica(logisticaId),
      OR: [
        { createdAt: range },
        { ruta: { fecha: range } },
      ],
    },
    select: {
      id: true,
      direccion: true,
      lat: true,
      lng: true,
      destinatario: true,
      estado: true,
      orden: true,
    },
  });

  envios = await ensureEnviosCoords(envios);

  const points: MapPoint[] = envios
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({
      id: e.id,
      lat: e.lat!,
      lng: e.lng!,
      label: e.destinatario,
      sublabel: e.direccion,
      estado: e.estado,
      orden: e.orden ?? undefined,
    }));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Mapa del día"
        description={`${points.length} de ${envios.length} envío(s) con coordenadas`}
      >
        <form className="flex items-end gap-2">
          <div>
            <label htmlFor="fecha" className="mb-1 block text-xs text-muted-foreground">
              Fecha
            </label>
            <input
              id="fecha"
              name="fecha"
              type="date"
              defaultValue={selectedDate}
              className="h-9 rounded-lg border bg-background px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Ver
          </button>
        </form>
      </PageHeader>

      <div className="surface-card overflow-hidden">
        <MapaDiaLayout points={points} height="calc(100vh - 260px)" />
      </div>
    </div>
  );
}
