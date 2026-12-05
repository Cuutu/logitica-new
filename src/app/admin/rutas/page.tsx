import { requireAdmin } from "@/lib/session";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import { getChoferesRutasFecha } from "@/lib/asignacion/choferes-dia-fecha";
import { getMapaRutasHoy } from "@/lib/rutas/mapa-hoy";
import { getDepositoLogistica } from "@/lib/logistica-deposito";
import { envioWhereLogistica } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import {
  diaPlanEtiqueta,
  diaPlanFrase,
  fechaKeyDePlan,
  hrefConDia,
  parseDiaPlan,
  sinRutasFuturas,
} from "@/lib/asignacion/dia-plan";
import { RutasAtrasadasAlert } from "@/components/admin/rutas-atrasadas-alert";
import { RutasChoferesList } from "@/components/rutas/rutas-choferes-list";
import { RutasMapaHoy } from "@/components/rutas/rutas-mapa-hoy";

type PageProps = {
  searchParams: Promise<{ mapa?: string; dia?: string }>;
};

const RUTAS_PATH = "/admin/rutas";

export default async function AdminRutasPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { mapa, dia: diaParam } = await searchParams;
  const now = new Date();
  /** Vista del día elegido: hoy (default) o mañana, en la URL (?dia=manana). */
  const dia = parseDiaPlan(diaParam);
  const fechaKey = fechaKeyDePlan(dia, now);
  // Mapa del día elegido: hoy (rutas en la calle) o mañana (planificación).
  const mapaAbierto = mapa === "1" || mapa === "true";

  const [choferes, rutasAtrasadasRaw, enviosPendientes, deposito, mapaData] =
    await Promise.all([
      getChoferesRutasFecha(logisticaId, fechaKey),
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
      mapaAbierto
        ? getMapaRutasHoy(logisticaId, { fechaKey })
        : Promise.resolve(null),
    ]);

  // Una ruta de mañana nunca está "atrasada".
  const rutasAtrasadas = sinRutasFuturas(rutasAtrasadasRaw, now);

  const choferesOptions = choferes.map((c) => ({
    id: c.choferId,
    nombre: c.nombre,
  }));

  return (
    <RutasMapaHoy
      key={dia}
      initialMapa={mapaData}
      defaultOpen={mapaAbierto}
      deposito={deposito}
      choferes={choferesOptions}
      dia={dia}
      diaNav={{
        hrefs: {
          hoy: hrefConDia(RUTAS_PATH, "hoy"),
          manana: hrefConDia(RUTAS_PATH, "manana"),
        },
        labels: {
          hoy: diaPlanEtiqueta("hoy", now),
          manana: diaPlanEtiqueta("manana", now),
        },
      }}
    >
      {dia === "hoy" && rutasAtrasadas.length > 0 && (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} showBrowseLink={false} />
      )}

      <RutasChoferesList
        choferes={choferes}
        enviosPendientes={enviosPendientes}
        dia={dia}
        diaFrase={diaPlanFrase(dia, now)}
      />
    </RutasMapaHoy>
  );
}
