"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

/** `query` = filtros del listado (sin página): el CSV exporta lo mismo que se ve. */
export function ExportarCsvButton({
  query = "",
  filtrado = false,
}: {
  query?: string;
  filtrado?: boolean;
}) {
  const href = query
    ? `/api/admin/envios/export?${query}`
    : "/api/admin/envios/export";
  return (
    <AdminWriteOnly>
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        title={
          filtrado
            ? "Exporta los envíos con los filtros aplicados (todas las páginas)"
            : "Exporta todos los envíos"
        }
        render={<a href={href} download />}
      >
        <Download className="size-4" />
        {filtrado ? "Exportar CSV (filtrado)" : "Exportar CSV"}
      </Button>
    </AdminWriteOnly>
  );
}
