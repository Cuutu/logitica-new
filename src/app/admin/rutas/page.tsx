import { requireAdmin } from "@/lib/session";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import { getChoferesRutasHoy } from "@/lib/admin-choferes-dia";
import { getMapaRutasHoy } from "@/lib/rutas/mapa-hoy";
import { getDepositoLogistica } from "@/lib/logistica-deposito";
import { envioWhereLogistica } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { RutasAtrasadasAlert } from "@/components/admin/rutas-atrasadas-alert";
import { RutasChoferesList } from "@/components/rutas/rutas-choferes-list";
import { RutasMapaHoy } from "@/components/rutas/rutas-mapa-hoy";

type PageProps = {
  searchParams: Promise<{ mapa?: string }>;
};

export default async function AdminRutasPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { mapa } = await searchParams;
  const mapaAbierto = mapa === "1" || mapa === "true";

  const [choferes, rutasAtrasadas, enviosPendientes, deposito, mapaData] =
    await Promise.all([
      getChoferesRutasHoy(logisticaId),
      getRutasAtrasadas(logisticaId, 10),
      prisma.envio.findMany({
        where: {
          estado: "PENDIENTE",
          rutaId: null,
          ...envioWhereLogistica(logisticaId),
        },
        orderBy: { createdAt: "asc" },
        take: 150,
        select: {
          id: true,
          direccion: true,
          barrio: true,
          localidad: true,
          zona: { select: { nombre: true } },
        },
      }),
      getDepositoLogistica(logisticaId),
      // Mapa solo si ?mapa=1 — si no, client lo pide al abrir
      mapaAbierto ? getMapaRutasHoy(logisticaId) : Promise.resolve(null),
    ]);

  const choferesOptions = choferes.map((c) => ({
    id: c.choferId,
    nombre: c.nombre,
  }));

  return (
    <RutasMapaHoy
      initialMapa={mapaData}
      defaultOpen={mapaAbierto}
      deposito={deposito}
      choferes={choferesOptions}
    >
      {rutasAtrasadas.length > 0 && (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} showBrowseLink={false} />
      )}

      <RutasChoferesList
        choferes={choferes}
        enviosPendientes={enviosPendientes}
      />
    </RutasMapaHoy>
  );
}
