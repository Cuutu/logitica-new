"use client";

import { useState } from "react";
import { FileSpreadsheet, ImageUp, PackagePlus, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImportarExcelDialog } from "@/components/envios/importar-excel-dialog";
import { ImportarScreenshotDialog } from "@/components/envios/importar-screenshot-dialog";
import { NuevoEnvioSheet } from "@/components/envios/nuevo-envio-sheet";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import type { ZonaOption } from "@/components/envios/zona-select-field";
import { cn } from "@/lib/utils";

type Cliente = { id: string; nombre: string };

type Method = "excel" | "captura" | "manual";

const methods = [
  {
    id: "excel" as const,
    label: "Importar Excel",
    description: "Subí .xlsx, .xls o .csv con varios pedidos",
    icon: FileSpreadsheet,
  },
  {
    id: "captura" as const,
    label: "Desde captura",
    description: "Foto o pegado de pantalla — la IA lee los pedidos",
    icon: ImageUp,
  },
  {
    id: "manual" as const,
    label: "Manual",
    description: "Un envío a la vez con dirección y ventana horaria",
    icon: PackagePlus,
  },
] satisfies Array<{
  id: Method;
  label: string;
  description: string;
  icon: typeof FileSpreadsheet;
}>;

export function NuevoEnvioMethodDialog({
  clientes,
  zonas = [],
  triggerClassName,
}: {
  clientes: Cliente[];
  zonas?: ZonaOption[];
  triggerClassName?: string;
}) {
  const [chooserOpen, setChooserOpen] = useState(false);
  const [excelOpen, setExcelOpen] = useState(false);
  const [capturaOpen, setCapturaOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  function openMethod(method: Method) {
    setChooserOpen(false);
    window.setTimeout(() => {
      if (method === "excel") setExcelOpen(true);
      if (method === "captura") setCapturaOpen(true);
      if (method === "manual") setManualOpen(true);
    }, 120);
  }

  return (
    <AdminWriteOnly>
      <Button
        onClick={() => setChooserOpen(true)}
        size="sm"
        className={cn(
          "h-9 shrink-0 rounded-full px-4 text-sm font-medium",
          triggerClassName,
        )}
      >
        Nuevo envío
      </Button>

      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md" showCloseButton>
          <DialogHeader className="space-y-1 border-b px-4 py-4 pr-12 text-left">
            <DialogTitle>Nuevo envío</DialogTitle>
            <DialogDescription>
              Elegí cómo querés cargar los pedidos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 p-4">
            {methods.map(({ id, label, description, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => openMethod(id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card p-3.5 text-left transition-colors",
                  "hover:border-primary/30 hover:bg-primary/5 active:bg-primary/10",
                )}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <ImportarExcelDialog
        clientes={clientes}
        open={excelOpen}
        onOpenChange={setExcelOpen}
        hideTrigger
      />
      <ImportarScreenshotDialog
        clientes={clientes}
        open={capturaOpen}
        onOpenChange={setCapturaOpen}
        hideTrigger
      />
      <NuevoEnvioSheet
        clientes={clientes}
        zonas={zonas}
        open={manualOpen}
        onOpenChange={setManualOpen}
        hideTrigger
      />
    </AdminWriteOnly>
  );
}
