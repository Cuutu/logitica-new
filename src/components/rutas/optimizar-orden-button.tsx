"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { previewOptimizarEnvios } from "@/app/admin/rutas/optimize-actions";
import {
  avisoParadasSinUbicacion,
  formatRouteDistance,
} from "@/lib/route-optimize";
import { formatRoadDuration } from "@/lib/routing/osrm";

type Props = {
  envioIds: string[];
  lockedIds?: string[];
  onOptimized: (orderedIds: string[]) => void;
  disabled?: boolean;
  size?: "sm" | "default";
};

export function OptimizarOrdenButton({
  envioIds,
  lockedIds,
  onOptimized,
  disabled,
  size = "sm",
}: Props) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (envioIds.length < 2) {
      toast.error("Seleccioná al menos 2 paradas");
      return;
    }

    startTransition(async () => {
      const result = await previewOptimizarEnvios({ envioIds, lockedIds });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      onOptimized(result.orderedIds);

      if (result.savedKm > 0.05) {
        const mode =
          result.routingMode === "road" ? "por calles" : "aprox.";
        const dur =
          result.durationMin != null
            ? ` · ${formatRoadDuration(result.durationMin * 60)}`
            : "";
        toast.success(
          `Orden optimizado ${mode} · ${formatRouteDistance(result.distanceKm)} (−${formatRouteDistance(result.savedKm)})${dur}`,
        );
      } else {
        toast.message("Orden ya era óptimo");
      }

      const aviso = avisoParadasSinUbicacion(result.sinUbicacion);
      if (aviso) {
        toast.warning(aviso.titulo, {
          description: aviso.detalle,
          duration: 10_000,
        });
      }
    });
  }

  return (
    <AdminWriteOnly>
      <Button
        type="button"
        variant="secondary"
        size={size}
        disabled={disabled || pending || envioIds.length < 2}
        onClick={handleClick}
        className="min-h-10"
      >
        <Sparkles className="mr-1.5 size-4" />
        {pending ? "Calculando..." : "Optimizar orden"}
      </Button>
    </AdminWriteOnly>
  );
}
