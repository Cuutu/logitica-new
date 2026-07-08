"use client";

import { NuevoEnvioSheet } from "@/components/envios/nuevo-envio-sheet";
import { ImportarExcelDialog } from "@/components/envios/importar-excel-dialog";
import { ImportarScreenshotDialog } from "@/components/envios/importar-screenshot-dialog";
import { ExportarCsvButton } from "@/components/envios/exportar-csv-button";
import Link from "next/link";
import { Tag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

type Cliente = { id: string; nombre: string };

export function EnviosHeaderActions({ clientes }: { clientes: Cliente[] }) {
  return (
    <>
      <ExportarCsvButton />
      <Link
        href="/admin/etiquetas"
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        <Tag className="mr-2 size-4" />
        Etiquetas
      </Link>
      <AdminWriteOnly>
        <ImportarExcelDialog />
        <ImportarScreenshotDialog clientes={clientes} />
        <NuevoEnvioSheet clientes={clientes} />
      </AdminWriteOnly>
    </>
  );
}
