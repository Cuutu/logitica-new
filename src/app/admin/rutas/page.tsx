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

  const [choferes, rutasAtrasadas, enviosPendientes, mapaData, deposito] =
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
      select: {
        id: true,
        direccion: true,
        barrio: true,
        localidad: true,
        zona: { select: { nombre: true } },
      },
    }),
    getMapaRutasHoy(logisticaId),
    getDepositoLogistica(logisticaId),
  ]);

  return (
    <RutasMapaHoy
      points={mapaData.points}
      routes={mapaData.routes}
      defaultOpen={mapaAbierto}
      deposito={deposito}
    >
      {rutasAtrasadas.length > 0 && (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} />
      )}

      <RutasChoferesList
        choferes={choferes}
        enviosPendientes={enviosPendientes}
      />
    </RutasMapaHoy>
  );
}
