import { requireChofer } from "@/lib/session";
import { getChoferDiaView } from "@/lib/rutas/chofer-dia";
import { ChoferRutaView } from "@/components/chofer/chofer-ruta-view";

export default async function ChoferPage() {
  const session = await requireChofer();
  const dia = await getChoferDiaView(session.user.choferId!);

  return (
    <ChoferRutaView initialDia={dia} choferNombre={session.user.nombre} />
  );
}
