"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

export function ExportarCsvButton() {
  return (
    <AdminWriteOnly>
      <Button variant="outline" render={<a href="/api/admin/envios/export" download />}>
        <Download className="size-4" />
        Exportar CSV
      </Button>
    </AdminWriteOnly>
  );
}
