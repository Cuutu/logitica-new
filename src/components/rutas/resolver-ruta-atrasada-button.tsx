"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolverRutaAtrasadaAction } from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

export function ResolverRutaAtrasadaButton({
  rutaId,
  paradasPendientes,
  compact = false,
}: {
  rutaId: string;
  paradasPendientes: number;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const label =
    paradasPendientes > 0
      ? compact
        ? "Mover a hoy"
        : `Mover a hoy (${paradasPendientes})`
      : compact
        ? "Cerrar ruta"
        : "Cerrar ruta";

  return (
    <AdminWriteOnly>
      <Button
        type="button"
        variant={compact ? "outline" : "default"}
        size="sm"
        className={
          compact
            ? "h-9 w-full shrink-0 sm:w-auto"
            : undefined
        }
        disabled={pending}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          startTransition(async () => {
            const result = await resolverRutaAtrasadaAction(rutaId);
            if ("error" in result && result.error) {
              toast.error(result.error);
              return;
            }
            if ((result.movidos ?? 0) > 0) {
              toast.success(
                `${result.movidos} parada(s) movidas a la ruta de hoy.`,
              );
            } else {
              toast.success("Ruta cerrada.");
            }
            router.refresh();
          });
        }}
      >
        {pending ? "..." : label}
      </Button>
    </AdminWriteOnly>
  );
}
