"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImageUp, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  extractPedidosFromScreenshot,
  importPedidosFromScreenshot,
  type ExtractedPedidoRow,
} from "@/app/admin/envios/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Cliente = { id: string; nombre: string };

type ImportResult = {
  error?: string;
  success?: true;
  pedidos?: ExtractedPedidoRow[];
  created?: number;
  errors?: string[];
};

type Props = {
  clientes?: Cliente[];
  fixedClienteId?: string;
  onExtract?: (formData: FormData) => Promise<ImportResult>;
  onImport?: (pedidos: ExtractedPedidoRow[]) => Promise<ImportResult>;
};

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export function ImportarScreenshotDialog({
  clientes = [],
  fixedClienteId,
  onExtract,
  onImport,
}: Props) {
  const [open, setOpen] = useState(false);
  const [clienteId, setClienteId] = useState(fixedClienteId ?? "");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ExtractedPedidoRow[]>([]);
  const [extracting, startExtract] = useTransition();
  const [importing, startImport] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingFileRef = useRef<File | null>(null);

  function resetState() {
    setClienteId("");
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setFileName("");
    setRows([]);
    pendingFileRef.current = null;
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) resetState();
  }

  function loadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Solo imágenes");
      return;
    }

    pendingFileRef.current = file;
    setFileName(file.name);
    setRows([]);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
  }

  function handlePaste(e: React.ClipboardEvent) {
    const item = Array.from(e.clipboardData.items).find((i) =>
      i.type.startsWith("image/"),
    );
    if (!item) return;

    const file = item.getAsFile();
    if (file) {
      e.preventDefault();
      loadFile(file);
    }
  }

  function handleExtract() {
    const file = pendingFileRef.current;
    if (!file) {
      toast.error("Subí o pegá una captura primero");
      return;
    }

    startExtract(async () => {
      const formData = new FormData();
      formData.set("file", file);

      const result = onExtract
        ? await onExtract(formData)
        : await extractPedidosFromScreenshot(formData);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      setRows(result.pedidos ?? []);
      toast.success(`${result.pedidos?.length ?? 0} pedido(s) detectados`);
    });
  }

  function updateRow(index: number, patch: Partial<ExtractedPedidoRow>) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function handleImport() {
    const targetClienteId = fixedClienteId || clienteId;
    if (!targetClienteId && !onImport) {
      toast.error("Seleccioná un cliente");
      return;
    }

    startImport(async () => {
      const result = onImport
        ? await onImport(rows)
        : await importPedidosFromScreenshot({
            clienteId: targetClienteId,
            pedidos: rows,
          });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.errors?.length) {
        toast.warning(
          `${result.created} creados. ${result.errors.length} con error.`,
        );
      } else {
        toast.success(`${result.created} envíos creados`);
      }

      handleOpenChange(false);
    });
  }

  const busy = extracting || importing;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        <ImageUp className="mr-2 size-4" />
        Desde captura
      </DialogTrigger>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
        onPaste={handlePaste}
      >
        <DialogHeader>
          <DialogTitle>Importar desde captura</DialogTitle>
          <DialogDescription>
            Subí screenshot de WhatsApp, Excel, ML, etc. La IA extrae pedidos;
            revisás y confirmás. También podés pegar con Ctrl+V.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!fixedClienteId && !onImport && (
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cliente para todos los pedidos *
              </Label>
              <Select
                value={clienteId}
                onValueChange={(v) => setClienteId(v ?? "")}
                items={clientes.map((c) => ({
                  value: c.id,
                  label: c.nombre,
                }))}
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFileChange}
            className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90"
          />

          {previewUrl && (
            <div className="overflow-hidden rounded-lg border bg-muted/30">
              <div className="relative max-h-48 w-full">
                <Image
                  src={previewUrl}
                  alt="Vista previa captura"
                  width={800}
                  height={400}
                  unoptimized
                  className="mx-auto max-h-48 w-auto object-contain"
                />
              </div>
              {fileName && (
                <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                  {fileName}
                </p>
              )}
            </div>
          )}

          <Button
            type="button"
            variant="secondary"
            onClick={handleExtract}
            disabled={busy || !previewUrl}
            className="w-full sm:w-auto"
          >
            <Sparkles className="mr-2 size-4" />
            {extracting ? "Analizando..." : "Extraer pedidos con IA"}
          </Button>

          {rows.length > 0 && (
            <div className="max-h-[320px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Destinatario</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Dirección</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, i) => (
                    <TableRow key={i}>
                      <TableCell className="p-1">
                        <Input
                          value={row.destinatario}
                          onChange={(e) =>
                            updateRow(i, { destinatario: e.target.value })
                          }
                          className="h-8 min-w-[120px]"
                        />
                      </TableCell>
                      <TableCell className="p-1">
                        <Input
                          value={row.telefono ?? ""}
                          onChange={(e) =>
                            updateRow(i, { telefono: e.target.value })
                          }
                          className="h-8 min-w-[100px]"
                        />
                      </TableCell>
                      <TableCell className="p-1">
                        <Input
                          value={row.direccion}
                          onChange={(e) =>
                            updateRow(i, { direccion: e.target.value })
                          }
                          className="h-8 min-w-[180px]"
                        />
                      </TableCell>
                      <TableCell className="p-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-destructive"
                          onClick={() => removeRow(i)}
                        >
                          ×
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleImport}
              disabled={
                busy ||
                rows.length === 0 ||
                (!onImport && !fixedClienteId && (!clienteId || clientes.length === 0))
              }
            >
              {importing
                ? "Creando envíos..."
                : `Confirmar (${rows.length})`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
