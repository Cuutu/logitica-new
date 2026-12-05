import { requireChofer } from "@/lib/session";
import {
  getChoferAvisoManana,
  getChoferDiaView,
  getChoferJornadaTerminada,
  getChoferUbicacionHabilitada,
} from "@/lib/rutas/chofer-dia";
import { ChoferRutaView } from "@/components/chofer/chofer-ruta-view";

export default async function ChoferPage() {
  const session = await requireChofer();
  const choferId = session.user.choferId!;
  const [dia, ubicacionHabilitada, avisoManana] = await Promise.all([
    getChoferDiaView(choferId),
    getChoferUbicacionHabilitada(choferId),
    getChoferAvisoManana(choferId),
  ]);
  // Sin rutas abiertas hoy: ¿ya terminó la jornada?
  const jornadaTerminada = dia ? null : await getChoferJornadaTerminada(choferId);

  return (
    <ChoferRutaView
      initialDia={dia}
      choferNombre={session.user.nombre}
      ubicacionHabilitada={ubicacionHabilitada}
      jornadaTerminada={jornadaTerminada}
      avisoManana={avisoManana}
    />
  );
}
