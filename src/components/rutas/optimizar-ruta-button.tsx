"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { optimizarRuta } from "@/app/admin/rutas/optimize-actions";
import {
  avisoParadasSinUbicacion,
  formatRouteDistance,
} from "@/lib/route-optimize";
import { envioDetailHref, sinUbicacionHref } from "@/app/admin/envios/filtros";
import { formatRoadDuration } from "@/lib/routing/osrm";

export function OptimizarRutaButton({
  rutaId,
  disabled,
}: {
  rutaId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await optimizarRuta(rutaId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      const dur =
        result.durationMin != null
          ? ` · ${formatRoadDuration(result.durationMin * 60)}`
          : "";
      toast.success(
        result.message ??
          (result.distanceKm != null
            ? `${formatRouteDistance(result.distanceKm)} total${dur}`
            : "Ruta optimizada"),
      );

      const sin = result.sinUbicacion ?? [];
      const aviso = avisoParadasSinUbicacion(sin);
      if (aviso) {
        const href =
          sin.length === 1
            ? envioDetailHref(sin[0]!.id)
            : sinUbicacionHref(
                result.choferId ? { choferId: result.choferId } : {},
              );
        toast.warning(aviso.titulo, {
          description: aviso.detalle,
          duration: 12_000,
          action: {
            label: sin.length === 1 ? "Corregir" : "Ver",
            onClick: () => router.push(href),
          },
        });
      }
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || pending}
        onClick={handleClick}
      >
        <Sparkles className="size-3.5" />
        {pending ? "Optimizando..." : "Optimizar"}
      </Button>
    </AdminWriteOnly>
  );
}
