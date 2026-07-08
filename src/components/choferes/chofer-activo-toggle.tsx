"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleChoferActivo } from "@/app/admin/actions";

export function ChoferActivoToggle({
  choferId,
  activo,
}: {
  choferId: string;
  activo: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      await toggleChoferActivo(choferId, !activo);
      toast.success(activo ? "Chofer desactivado" : "Chofer activado");
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Badge variant={activo ? "default" : "secondary"}>
        {activo ? "Activo" : "Inactivo"}
      </Badge>
      <Button variant="ghost" size="sm" onClick={toggle} disabled={pending}>
        {activo ? "Desactivar" : "Activar"}
      </Button>
    </div>
  );
}
