"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { optimizarRuta } from "@/app/admin/rutas/optimize-actions";
import { formatRouteDistance } from "@/lib/route-optimize";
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
          `${formatRouteDistance(result.distanceKm)} total${dur}`,
      );
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled || pending}
        onClick={handleClick}
        className="min-h-10"
      >
        <Sparkles className="mr-1.5 size-4" />
        {pending ? "Optimizando..." : "Optimizar ruta"}
      </Button>
    </AdminWriteOnly>
  );
}
