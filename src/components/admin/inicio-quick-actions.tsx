"use client";

import { NuevoEnvioSheet } from "@/components/envios/nuevo-envio-sheet";
import { ImportarExcelDialog } from "@/components/envios/importar-excel-dialog";
import { ImportarScreenshotDialog } from "@/components/envios/importar-screenshot-dialog";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import type { ZonaOption } from "@/components/envios/zona-select-field";

type Cliente = { id: string; nombre: string };

const btnBase =
  "h-11 w-full touch-manipulation justify-center rounded-full px-3 text-sm sm:h-9 sm:w-auto";

export function InicioQuickActions({
  clientes,
  zonas = [],
}: {
  clientes: Cliente[];
  zonas?: ZonaOption[];
}) {
  return (
    <AdminWriteOnly>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
        <ImportarExcelDialog
          clientes={clientes}
          triggerClassName={btnBase}
          triggerLabel="Excel"
        />
        <ImportarScreenshotDialog
          clientes={clientes}
          triggerClassName={btnBase}
          triggerLabel="Captura"
        />
        <div className="col-span-2 sm:contents">
          <NuevoEnvioSheet
            clientes={clientes}
            zonas={zonas}
            triggerClassName={btnBase}
          />
        </div>
      </div>
    </AdminWriteOnly>
  );
}
