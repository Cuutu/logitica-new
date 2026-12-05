"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { salirARuta } from "@/app/chofer/actions";
import {
  queueSalirARutaOffline,
  shouldUseOfflineQueue,
} from "@/lib/chofer-offline/sync";
import { dispatchRutaIniciadaLocal } from "@/lib/chofer-offline/route-cache";
import { isLikelyNetworkError } from "@/lib/chofer-offline/utils";
import { Truck } from "lucide-react";

export function SalirARutaButton({
  rutaId,
  asignadoIds = [],
}: {
  rutaId?: string;
  asignadoIds?: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const offline = await shouldUseOfflineQueue();

      if (offline) {
        const q = await queueSalirARutaOffline();
        if ("error" in q && q.error) {
          toast.error(q.error);
          return;
        }
        if (asignadoIds.length > 0) {
          dispatchRutaIniciadaLocal(asignadoIds);
        }
        toast.success("Salida guardada — se sincroniza al tener señal");
        return;
      }

      let result: Awaited<ReturnType<typeof salirARuta>>;
      try {
        result = await salirARuta(rutaId);
      } catch (err) {
        // Solo un corte de red va a la cola; otro error se muestra.
        if (!isLikelyNetworkError(err)) {
          toast.error("No se pudo iniciar la ruta. Probá de nuevo.");
          return;
        }
        const q = await queueSalirARutaOffline();
        if ("error" in q && q.error) {
          toast.error(q.error);
          return;
        }
        if (asignadoIds.length > 0) {
          dispatchRutaIniciadaLocal(asignadoIds);
        }
        toast.success("Sin señal estable — salida guardada en el celular");
        return;
      }

      if ("error" in result && result.error) {
        // Error de negocio (ej. no hay paradas por iniciar): no se encola.
        toast.error(result.error);
        router.refresh();
        return;
      }

      const n = "paradas" in result && result.paradas ? result.paradas : 0;
      toast.success(
        n > 1
          ? `¡Ruta iniciada! ${n} paradas en camino`
          : "¡Ruta iniciada! Paradas en camino",
      );
      router.refresh();
    });
  }

  return (
    <Button
      size="lg"
      className="h-16 w-full text-lg"
      onClick={handleClick}
      disabled={pending}
    >
      <Truck className="mr-2 size-5" />
      {pending ? "Iniciando..." : "Salir a ruta"}
    </Button>
  );
}
