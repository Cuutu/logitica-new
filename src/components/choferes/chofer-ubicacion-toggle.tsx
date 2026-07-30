"use client";

import { useTransition } from "react";
import { MapPin, MapPinOff } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleChoferUbicacion } from "@/app/admin/actions";
import { cn } from "@/lib/utils";

export function ChoferUbicacionToggle({
  choferId,
  habilitada,
  compact,
}: {
  choferId: string;
  habilitada: boolean;
  compact?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await toggleChoferUbicacion(choferId, !habilitada);
      if (result && "error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        habilitada
          ? "GPS desactivado para este chofer"
          : "GPS activado para este chofer",
      );
    });
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        title={habilitada ? "GPS activo — tocar para apagar" : "GPS apagado — tocar para encender"}
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition",
          habilitada
            ? "bg-sky-500/15 text-sky-400"
            : "bg-muted text-muted-foreground",
          pending && "opacity-60",
        )}
      >
        {habilitada ? (
          <MapPin className="size-3" aria-hidden />
        ) : (
          <MapPinOff className="size-3" aria-hidden />
        )}
        GPS
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Badge
        variant={habilitada ? "default" : "secondary"}
        className={cn(
          "gap-1",
          habilitada && "bg-sky-600 hover:bg-sky-600",
        )}
      >
        {habilitada ? (
          <MapPin className="size-3" aria-hidden />
        ) : (
          <MapPinOff className="size-3" aria-hidden />
        )}
        {habilitada ? "GPS activo" : "GPS apagado"}
      </Badge>
      <Button variant="ghost" size="sm" onClick={toggle} disabled={pending}>
        {habilitada ? "Apagar GPS" : "Activar GPS"}
      </Button>
    </div>
  );
}
