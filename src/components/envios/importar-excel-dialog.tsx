"use client";

import { useRef, useState, useTransition } from "react";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  importEnviosCsv,
  type CsvEnvioRow,
} from "@/app/admin/envios/actions";
import {
  parseSpreadsheetFile,
  SPREADSHEET_COLUMNS_HINT,
  type SpreadsheetEnvioRow,
} from "@/lib/import-spreadsheet";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  /** Portal cliente: sin columna cliente, usa acción externa */
  mode?: "admin" | "cliente";
  onImportCliente?: (rows: SpreadsheetEnvioRow[]) => Promise<{
    error?: string;
    created?: number;
    errors?: string[];
  }>;
};

export function ImportarExcelDialog({
  mode = "admin",
  onImportCliente,
}: Props) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<SpreadsheetEnvioRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const parsed = await parseSpreadsheetFile(file);
      setRows(parsed);
      if (!parsed.length) toast.error("No se encontraron filas válidas");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al leer archivo");
      setRows([]);
    }
  }

  function handleImport() {
    startTransition(async () => {
      if (mode === "cliente" && onImportCliente) {
        const result = await onImportCliente(rows);
        if (result.error) {
          toast.error(result.error);
          return;
        }
        if (result.errors?.length) {
          toast.warning(
            `${result.created} importados. ${result.errors.length} con error.`,
          );
        } else {
          toast.success(`${result.created} envíos importados`);
        }
        handleOpenChange(false);
        return;
      }

      const adminRows: CsvEnvioRow[] = rows.map((r) => ({
        destinatario: r.destinatario,
        telefono: r.telefono,
        direccion: r.direccion,
        cliente: r.cliente ?? "",
        ventana_desde: r.ventana_desde,
        ventana_hasta: r.ventana_hasta,
      }));

      const result = await importEnviosCsv(adminRows);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.errors?.length) {
        toast.warning(
          `${result.created} importados. ${result.errors.length} con error.`,
        );
      } else {
        toast.success(`${result.created} envíos importados`);
      }

      handleOpenChange(false);
    });
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setRows([]);
      setFileName("");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const columnsHint =
    mode === "admin"
      ? `${SPREADSHEET_COLUMNS_HINT}, ventana_desde, ventana_hasta`
      : SPREADSHEET_COLUMNS_HINT;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className={cn(buttonVariants({ variant: "outline" }))}>
        <FileSpreadsheet className="mr-2 size-4" />
        Importar Excel
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar envíos desde Excel</DialogTitle>
          <DialogDescription>
            Archivo .xlsx, .xls o .csv con columnas: {columnsHint}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            onChange={handleFile}
            className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90"
          />

          {fileName && (
            <p className="text-sm text-muted-foreground">
              {fileName} — {rows.length} fila(s)
            </p>
          )}

          {rows.length > 0 && (
            <div className="max-h-[320px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Destinatario</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Dirección</TableHead>
                    {mode === "admin" && <TableHead>Cliente</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 20).map((row, i) => (
                    <TableRow key={i}>
                      <TableCell>{row.destinatario}</TableCell>
                      <TableCell>{row.telefono ?? "—"}</TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {row.direccion}
                      </TableCell>
                      {mode === "admin" && (
                        <TableCell>{row.cliente ?? "—"}</TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {rows.length > 20 && (
                <p className="p-2 text-xs text-muted-foreground">
                  +{rows.length - 20} filas más...
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleImport}
              disabled={pending || rows.length === 0}
            >
              {pending ? "Importando..." : `Confirmar (${rows.length})`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
