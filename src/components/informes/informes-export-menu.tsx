"use client";

import { useState } from "react";
import {
  ChevronRight,
  Download,
  FileSpreadsheet,
  Package,
  Route as RouteIcon,
  Table,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { rutasHeaderActionClass } from "@/components/rutas/deposito-config-sheet";
import { cn } from "@/lib/utils";
import type { InformesPeriodKey } from "@/lib/informes/types";

const formats = [
  {
    id: "resumen" as const,
    label: "Resumen CSV",
    description: "KPIs y totales del período",
    icon: Table,
  },
  {
    id: "envios" as const,
    label: "Envíos CSV",
    description: "Listado detallado de envíos",
    icon: Package,
  },
  {
    id: "rutas" as const,
    label: "Rutas CSV",
    description: "Rutas y paradas del período",
    icon: RouteIcon,
  },
  {
    id: "excel" as const,
    label: "Excel completo",
    description: "Todo en un archivo .xlsx",
    icon: FileSpreadsheet,
  },
] satisfies Array<{
  id: "resumen" | "envios" | "rutas" | "excel";
  label: string;
  description: string;
  icon: typeof Table;
}>;

type Format = (typeof formats)[number]["id"];

export function InformesExportMenu({
  period,
  from,
  to,
}: {
  period: InformesPeriodKey;
  from: string;
  to: string;
}) {
  const [open, setOpen] = useState(false);

  const params = new URLSearchParams();
  if (period === "custom") {
    params.set("dias", "custom");
    params.set("desde", from);
    params.set("hasta", to);
  } else {
    params.set("dias", String(period));
  }
  const base = `/api/admin/informes/export?${params.toString()}`;

  const hrefs: Record<Format, string> = {
    resumen: base,
    envios: `${base}&tipo=envios`,
    rutas: `${base}&tipo=rutas`,
    excel: `${base}&format=xlsx&tipo=full`,
  };

  function exportFormat(format: Format) {
    setOpen(false);
    window.location.assign(hrefs[format]);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          rutasHeaderActionClass,
          "border-border/80 bg-muted/40 text-foreground hover:bg-muted/70",
        )}
      >
        <Download className="size-4 shrink-0 opacity-90" aria-hidden />
        Exportar
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md" showCloseButton>
          <DialogHeader className="space-y-1 border-b px-4 py-4 pr-12 text-left">
            <DialogTitle>Exportar</DialogTitle>
            <DialogDescription>
              Elegí el formato para descargar los datos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 p-4">
            {formats.map(({ id, label, description, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => exportFormat(id)}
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
    </>
  );
}
