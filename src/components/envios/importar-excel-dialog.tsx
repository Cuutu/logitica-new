"use client";

import { useEffect, useRef, useState, useTransition } from "react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getClientesForSelect,
  importEnviosCsv,
  normalizeSpreadsheetAi,
  type CsvEnvioRow,
} from "@/app/admin/envios/actions";
import { normalizeSpreadsheetClienteAi } from "@/app/cliente/actions";
import {
  parseSpreadsheetFile,
  spreadsheetFileToText,
  spreadsheetLooksUsable,
  spreadsheetMissingCliente,
  spreadsheetNeedsClienteSelect,
  spreadsheetUnmatchedClientes,
  SPREADSHEET_COLUMNS_HINT,
  type SpreadsheetEnvioRow,
} from "@/lib/import-spreadsheet";
import {
  GUIA_IMPORTAR_PATH,
  GUIA_TIENDA_IMPORTAR_PATH,
  PLANTILLA_CSV_PATH,
  PLANTILLA_TIENDA_CSV_PATH,
} from "@/lib/onboarding/kit";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  problemasDesdeLineas,
  type ImportProblema,
} from "@/lib/import-duplicados";
import {
  ImportarResultado,
  type ImportResultadoView,
} from "@/components/envios/importar-resultado";

type ClienteOption = { id: string; nombre: string };

type Props = {
  /** Portal cliente: sin columna cliente, usa acción externa */
  mode?: "admin" | "cliente";
  /** Admin: lista de clientes para el select (si falta, se carga al abrir) */
  clientes?: ClienteOption[];
  onImportCliente?: (rows: SpreadsheetEnvioRow[]) => Promise<{
    error?: string;
    created?: number;
    /** Detalle por fila (errores y duplicados omitidos). */
    problemas?: ImportProblema[];
    /** Legacy: "Fila N: motivo" */
    errors?: string[];
  }>;
  triggerClassName?: string;
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

const dialogShell =
  "flex max-h-[min(92dvh,880px)] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 " +
  "top-[max(0.75rem,env(safe-area-inset-top))] translate-y-0 " +
  "sm:top-1/2 sm:-translate-y-1/2 sm:max-w-2xl";

export function ImportarExcelDialog({
  mode = "admin",
  clientes: clientesProp,
  onImportCliente,
  triggerClassName,
  triggerLabel = "Importar Excel",
  open: openProp,
  onOpenChange: onOpenChangeProp,
  hideTrigger = false,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const [rows, setRows] = useState<SpreadsheetEnvioRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [reading, startReading] = useTransition();
  const [pending, startTransition] = useTransition();
  const [clientesCargados, setClientesCargados] = useState<ClienteOption[]>([]);
  const clientes = clientesProp?.length ? clientesProp : clientesCargados;
  const [defaultClienteId, setDefaultClienteId] = useState("");
  /** Resultado del import: el diálogo queda abierto mostrando el detalle. */
  const [resultado, setResultado] = useState<ImportResultadoView | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || mode !== "admin") return;
    if (clientesProp?.length) return;
    if (clientes.length) return;
    void getClientesForSelect()
      .then((list) => {
        setClientesCargados(list);
        if (list.length === 1) setDefaultClienteId(list[0]!.id);
      })
      .catch(() => undefined);
  }, [open, mode, clientesProp, clientes.length]);

  /** Local primero (ms). Interpretación avanzada solo si columnas raras / incompletas. */
  async function interpretFile(file: File): Promise<SpreadsheetEnvioRow[]> {
    const parsed = await parseSpreadsheetFile(file);
    if (spreadsheetLooksUsable(parsed)) {
      return parsed;
    }

    toast.message("Procesando columnas…");
    const text = await spreadsheetFileToText(file, 30);
    const result =
      mode === "cliente"
        ? await normalizeSpreadsheetClienteAi(text)
        : await normalizeSpreadsheetAi(text);

    if (!result.error && result.rows?.length) {
      toast.success("Columnas interpretadas");
      return result.rows as SpreadsheetEnvioRow[];
    }

    if (parsed.length) {
      toast.warning(
        "No se pudo interpretar; usando parse local parcial",
      );
      return parsed;
    }
    if (result.error) throw new Error(result.error);
    return [];
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setRows([]);

    startReading(async () => {
      try {
        const next = await interpretFile(file);
        setRows(next);
        if (!next.length) {
          toast.error("No se encontraron filas válidas");
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Error al leer archivo",
        );
        setRows([]);
      }
    });
  }

  function handleImport() {
    startTransition(async () => {
      if (mode === "cliente" && onImportCliente) {
        const result = await onImportCliente(rows);
        if (result.error) {
          // Si todas las filas fallaron, el servidor manda "Fila N: …" por línea.
          const problemas = problemasDesdeLineas([result.error]);
          if (problemas.some((p) => p.fila > 0)) {
            setResultado({ created: 0, createdIds: [], problemas });
            return;
          }
          toast.error(result.error);
          return;
        }
        const problemas =
          result.problemas ?? problemasDesdeLineas(result.errors ?? []);
        if (problemas.length === 0) {
          toast.success(`${result.created ?? 0} envíos importados`);
          handleOpenChange(false);
          return;
        }
        setResultado({
          created: result.created ?? 0,
          createdIds: [],
          problemas,
        });
        return;
      }

      const needsCliente =
        spreadsheetNeedsClienteSelect(rows, clientes);
      if (needsCliente && !defaultClienteId) {
        toast.error(
          spreadsheetMissingCliente(rows)
            ? "Elegí un cliente para las filas sin columna Cliente"
            : "Hay tiendas sin match — elegí un cliente para esas filas",
        );
        return;
      }

      const adminRows: CsvEnvioRow[] = rows.map((r) => ({
        destinatario: r.destinatario,
        telefono: r.telefono,
        email: r.email,
        direccion: r.direccion,
        cliente: r.cliente,
        ventana_desde: r.ventana_desde,
        ventana_hasta: r.ventana_hasta,
        pedido: r.pedido,
        fila: r.fila,
      }));

      const result = await importEnviosCsv(adminRows, {
        defaultClienteId: defaultClienteId || undefined,
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      if (result.created > 0) {
        toast.success(
          `${result.created} envío${result.created === 1 ? "" : "s"} importado${result.created === 1 ? "" : "s"}`,
        );
      }
      // Queda abierto: filas con error/duplicadas + estado de ubicación.
      setResultado({
        created: result.created,
        createdIds: result.createdIds,
        problemas: result.problemas,
      });
    });
  }

  function resetArchivo() {
    setResultado(null);
    setRows([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleOpenChange(next: boolean) {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChangeProp?.(next);
    if (!next) resetArchivo();
  }

  const missingCliente = mode === "admin" && spreadsheetMissingCliente(rows);
  const unmatchedClientes =
    mode === "admin" && rows.length
      ? spreadsheetUnmatchedClientes(rows, clientes)
      : [];
  const needsClienteSelect =
    mode === "admin" && spreadsheetNeedsClienteSelect(rows, clientes);
  const selectItems = clientes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));
  const busy = pending || reading;
  const preview = rows.slice(0, 20);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(buttonVariants({ variant: "outline" }), triggerClassName)}
        >
          <FileSpreadsheet className="size-4 shrink-0" />
          <span>{triggerLabel}</span>
        </DialogTrigger>
      ) : null}
      <DialogContent className={dialogShell} showCloseButton>
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
          <DialogTitle>Importar envíos desde Excel</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed sm:text-sm">
            .xlsx, .xls o .csv —{" "}
            {mode === "cliente"
              ? "columnas: destinatario, telefono, email, direccion, pedido (opcional), ventana_desde y ventana_hasta (HH:MM)"
              : SPREADSHEET_COLUMNS_HINT}{" "}
            <a
              href={mode === "cliente" ? PLANTILLA_TIENDA_CSV_PATH : PLANTILLA_CSV_PATH}
              className="font-medium text-primary underline-offset-2 hover:underline"
              download
            >
              Descargar plantilla
            </a>
            {" · "}
            <a
              href={mode === "cliente" ? GUIA_TIENDA_IMPORTAR_PATH : GUIA_IMPORTAR_PATH}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              Ver guía
            </a>
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          {resultado ? (
            <ImportarResultado
              resultado={resultado}
              seguirUbicacion={mode === "admin"}
            />
          ) : null}
          <div className={cn("space-y-4", resultado && "hidden")}>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={handleFile}
              disabled={busy}
              className="block w-full max-w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-60"
            />

            {mode === "admin" && (needsClienteSelect || !rows.length) ? (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Cliente
                  {missingCliente
                    ? " (requerido — la planilla no lo trae)"
                    : unmatchedClientes.length
                      ? " (requerido — hay tiendas sin match)"
                      : " (opcional si el CSV ya lo incluye)"}
                </Label>
                <Select
                  value={defaultClienteId || undefined}
                  onValueChange={(v) => v && setDefaultClienteId(v)}
                  items={selectItems}
                >
                  <SelectTrigger className="h-11 w-full">
                    <SelectValue placeholder="Elegir cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map((c) => (
                      <SelectItem key={c.id} value={c.id} label={c.nombre}>
                        {c.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {unmatchedClientes.length ? (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Sin match: {unmatchedClientes.slice(0, 5).join(", ")}
                    {unmatchedClientes.length > 5
                      ? ` (+${unmatchedClientes.length - 5})`
                      : ""}
                    . Esas filas usan el cliente elegido.
                  </p>
                ) : null}
              </div>
            ) : null}

            {fileName ? (
              <p className="break-all text-sm text-muted-foreground">
                {reading
                  ? `Leyendo ${fileName}...`
                  : `${fileName} — ${rows.length} fila(s)`}
              </p>
            ) : null}

            {rows.length > 0 && !reading ? (
              <>
                <ul className="space-y-2 md:hidden">
                  {preview.map((row, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5"
                    >
                      <p className="truncate text-sm font-medium">
                        {row.destinatario}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.telefono ?? "Sin teléfono"}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {row.direccion}
                      </p>
                      {mode === "admin" ? (
                        <p className="mt-1 text-[11px] font-medium text-primary">
                          {row.cliente ||
                            clientes.find((c) => c.id === defaultClienteId)
                              ?.nombre ||
                            "—"}
                        </p>
                      ) : null}
                    </li>
                  ))}
                  {rows.length > 20 ? (
                    <li className="px-1 text-xs text-muted-foreground">
                      +{rows.length - 20} filas más…
                    </li>
                  ) : null}
                </ul>

                <div className="hidden max-h-[280px] overflow-auto rounded-xl border md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Destinatario</TableHead>
                        <TableHead>Teléfono</TableHead>
                        <TableHead>Dirección</TableHead>
                        {mode === "admin" ? <TableHead>Cliente</TableHead> : null}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">
                            {row.destinatario}
                          </TableCell>
                          <TableCell>{row.telefono ?? "—"}</TableCell>
                          <TableCell className="max-w-[220px] truncate">
                            {row.direccion}
                          </TableCell>
                          {mode === "admin" ? (
                            <TableCell>
                              {row.cliente ||
                                clientes.find((c) => c.id === defaultClienteId)
                                  ?.nombre ||
                                "—"}
                            </TableCell>
                          ) : null}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {rows.length > 20 ? (
                    <p className="p-2 text-xs text-muted-foreground">
                      +{rows.length - 20} filas más…
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {resultado ? (
          <div className="flex shrink-0 gap-2 border-t bg-muted/20 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1"
              onClick={resetArchivo}
            >
              Importar otro archivo
            </Button>
            <Button
              type="button"
              className="h-11 flex-1"
              onClick={() => handleOpenChange(false)}
            >
              Cerrar
            </Button>
          </div>
        ) : (
          <div className="flex shrink-0 gap-2 border-t bg-muted/20 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="h-11 flex-1"
              onClick={handleImport}
              disabled={
                busy ||
                rows.length === 0 ||
                (mode === "admin" && needsClienteSelect && !defaultClienteId)
              }
            >
              {pending ? "Importando..." : `Confirmar (${rows.length})`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
