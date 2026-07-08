"use client";

import { ImportarExcelDialog } from "@/components/envios/importar-excel-dialog";
import { ImportarScreenshotDialog } from "@/components/envios/importar-screenshot-dialog";
import {
  importEnviosClienteSpreadsheet,
  extractPedidosClienteScreenshot,
  importPedidosClienteScreenshot,
} from "@/app/cliente/actions";

export function ClienteImportActions() {
  return (
    <div className="flex flex-wrap gap-2">
      <ImportarExcelDialog
        mode="cliente"
        onImportCliente={importEnviosClienteSpreadsheet}
      />
      <ImportarScreenshotDialog
        onExtract={extractPedidosClienteScreenshot}
        onImport={importPedidosClienteScreenshot}
      />
    </div>
  );
}
