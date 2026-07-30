import { requireChofer } from "@/lib/session";
import {
  getChoferDiaView,
  getChoferUbicacionHabilitada,
} from "@/lib/rutas/chofer-dia";
import { ChoferRutaView } from "@/components/chofer/chofer-ruta-view";

export default async function ChoferPage() {
  const session = await requireChofer();
  const choferId = session.user.choferId!;
  const [dia, ubicacionHabilitada] = await Promise.all([
    getChoferDiaView(choferId),
    getChoferUbicacionHabilitada(choferId),
  ]);

  return (
    <ChoferRutaView
      initialDia={dia}
      choferNombre={session.user.nombre}
      ubicacionHabilitada={ubicacionHabilitada}
    />
  );
}
