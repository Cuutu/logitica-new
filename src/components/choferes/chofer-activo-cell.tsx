"use client";

import { ChoferActivoToggle } from "@/components/choferes/chofer-activo-toggle";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { Badge } from "@/components/ui/badge";

export function ChoferActivoCell({
  choferId,
  activo,
}: {
  choferId: string;
  activo: boolean;
}) {
  const { canWrite } = useAdminPanel();

  if (canWrite) {
    return <ChoferActivoToggle choferId={choferId} activo={activo} />;
  }

  return (
    <Badge variant={activo ? "default" : "secondary"}>
      {activo ? "Activo" : "Inactivo"}
    </Badge>
  );
}
