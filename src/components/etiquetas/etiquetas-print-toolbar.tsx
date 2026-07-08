"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LABEL_FORMATS, type LabelFormatId } from "@/lib/etiquetas/types";

type Props = {
  count: number;
  formatId: LabelFormatId;
  autoPrint?: boolean;
};

export function EtiquetasPrintToolbar({ count, formatId, autoPrint }: Props) {
  useEffect(() => {
    if (autoPrint) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [autoPrint]);

  async function downloadPdf() {
    const params = new URLSearchParams(window.location.search);
    const ids = params.get("ids");
    const ruta = params.get("ruta");
    const formato = params.get("formato") ?? formatId;

    const res = await fetch("/api/admin/etiquetas/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: ids?.split(",").filter(Boolean),
        rutaId: ruta ?? undefined,
        formato,
        options: {
          showCliente: params.get("cliente") !== "0",
          showNotas: params.get("notas") !== "0",
          showOrden: params.get("orden") !== "0",
          showVentana: params.get("ventana") === "1",
          showChofer: params.get("chofer") === "1",
        },
      }),
    });

    if (!res.ok) {
      alert("Error al generar PDF");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `etiquetas-${formato}-${new Date().toISOString().slice(0, 10)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="etiqueta-print-toolbar sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b bg-white/95 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/etiquetas"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          <ArrowLeft className="mr-1 size-4" />
          Volver
        </Link>
        <div>
          <p className="text-sm font-semibold">
            {count} etiqueta{count !== 1 ? "s" : ""} — {LABEL_FORMATS[formatId].label}
          </p>
          <p className="text-xs text-muted-foreground">
            {LABEL_FORMATS[formatId].description}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={downloadPdf}>
          <Download className="mr-1 size-4" />
          Descargar PDF
        </Button>
        <Button type="button" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 size-4" />
          Imprimir
        </Button>
      </div>
    </div>
  );
}
