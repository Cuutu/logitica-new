"use client";

import { ChoferActivoToggle } from "@/components/choferes/chofer-activo-toggle";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { Badge } from "@/components/ui/badge";

export function ChoferActivoCell({
  choferId,
  activo,
  compact,
}: {
  choferId: string;
  activo: boolean;
  compact?: boolean;
}) {
  const { canWrite } = useAdminPanel();

  if (canWrite) {
    return (
      <ChoferActivoToggle
        choferId={choferId}
        activo={activo}
        compact={compact}
      />
    );
  }

  return (
    <Badge
      variant={activo ? "default" : "secondary"}
      className={compact ? "text-[11px]" : undefined}
    >
      {activo ? "Activo" : "Inactivo"}
    </Badge>
  );
}
