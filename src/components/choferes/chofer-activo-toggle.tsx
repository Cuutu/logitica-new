"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleChoferActivo } from "@/app/admin/actions";
import { cn } from "@/lib/utils";

export function ChoferActivoToggle({
  choferId,
  activo,
  compact,
}: {
  choferId: string;
  activo: boolean;
  compact?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      await toggleChoferActivo(choferId, !activo);
      toast.success(activo ? "Chofer desactivado" : "Chofer activado");
    });
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={cn(
          "rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition",
          activo
            ? "bg-primary/15 text-primary"
            : "bg-muted text-muted-foreground",
          pending && "opacity-60",
        )}
      >
        {activo ? "Activo" : "Inactivo"}
      </button>
    );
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
