"use client";

import { MapPin, MapPinOff } from "lucide-react";
import { ChoferUbicacionToggle } from "@/components/choferes/chofer-ubicacion-toggle";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { Badge } from "@/components/ui/badge";

export function ChoferUbicacionCell({
  choferId,
  habilitada,
  compact,
}: {
  choferId: string;
  habilitada: boolean;
  compact?: boolean;
}) {
  const { canWrite } = useAdminPanel();

  if (canWrite) {
    return (
      <ChoferUbicacionToggle
        choferId={choferId}
        habilitada={habilitada}
        compact={compact}
      />
    );
  }

  return (
    <Badge
      variant={habilitada ? "default" : "secondary"}
      className={compact ? "gap-1 text-[11px]" : "gap-1"}
    >
      {habilitada ? (
        <MapPin className="size-3" aria-hidden />
      ) : (
        <MapPinOff className="size-3" aria-hidden />
      )}
      {habilitada ? "GPS" : "Sin GPS"}
    </Badge>
  );
}
