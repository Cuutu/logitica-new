"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImageUp, X } from "lucide-react";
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
  extractPedidosFromScreenshot,
  importPedidosFromScreenshot,
  type ExtractedPedidoRow,
} from "@/app/admin/envios/actions";
import { compressImageForVision, mapPool } from "@/lib/import-fast";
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
  triggerClassName?: string;
  triggerLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

type PreviewItem = {
  id: string;
  name: string;
  url: string;
};

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_FILES = 20;

export function ImportarScreenshotDialog({
  clientes = [],
  fixedClienteId,
  onExtract,
  onImport,
  triggerClassName,
  triggerLabel = "Desde captura",
  open: openProp,
  onOpenChange: onOpenChangeProp,
  hideTrigger = false,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const [clienteId, setClienteId] = useState(fixedClienteId ?? "");
  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const [rows, setRows] = useState<ExtractedPedidoRow[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [extracting, startExtract] = useTransition();
  const [importing, startImport] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  function revokeAll(items: PreviewItem[]) {
    for (const p of items) URL.revokeObjectURL(p.url);
  }

  function resetState() {
    setClienteId(fixedClienteId ?? "");
    setPreviews((prev) => {
      revokeAll(prev);
      return [];
    });
    setRows([]);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleOpenChange(next: boolean) {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChangeProp?.(next);
    if (!next) resetState();
  }

  async function extractOne(file: File): Promise<ExtractedPedidoRow[]> {
    const ready = await compressImageForVision(file);
    const formData = new FormData();
    formData.set("file", ready);
    const result = onExtract
      ? await onExtract(formData)
      : await extractPedidosFromScreenshot(formData);
    if (result.error) throw new Error(result.error);
    return result.pedidos ?? [];
  }

  function loadFiles(files: File[], append: boolean) {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) {
      toast.error("Solo imágenes");
      return;
    }

    const existing = append ? previews.length : 0;
    const room = MAX_FILES - existing;
    if (room <= 0) {
      toast.error(`Máximo ${MAX_FILES} capturas`);
      return;
    }

    const batch = images.slice(0, room);
    if (images.length > room) {
      toast.message(`Solo se procesan ${room} (máx ${MAX_FILES})`);
    }

    if (!append) {
      setPreviews((prev) => {
        revokeAll(prev);
        return [];
      });
      setRows([]);
    }

    const newPreviews: PreviewItem[] = batch.map((file, i) => ({
      id: `${Date.now()}-${i}-${file.name}`,
      name: file.name,
      url: URL.createObjectURL(file),
    }));

    setPreviews((prev) => (append ? [...prev, ...newPreviews] : newPreviews));

    startExtract(async () => {
      const base = append ? [...rows] : [];
      setProgress({ done: 0, total: batch.length });

      const parts = await mapPool(
        batch,
        3,
        async (file) => {
          try {
            return await extractOne(file);
          } catch {
            return [] as ExtractedPedidoRow[];
          }
        },
        (done, total) => setProgress({ done, total }),
      );

      const collected = [...base, ...parts.flat()];
      const ok = parts.filter((p) => p.length > 0).length;
      const fail = batch.length - ok;

      setRows(collected);
      setProgress(null);

      if (!collected.length) {
        toast.error("No se detectaron pedidos en las capturas");
        return;
      }

      if (fail > 0) {
        toast.warning(
          `${collected.length} pedido(s) de ${ok} captura(s). ${fail} sin leer.`,
        );
      }
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list?.length) return;
    loadFiles(Array.from(list), false);
    e.target.value = "";
  }

  function handlePaste(e: React.ClipboardEvent) {
    const files = Array.from(e.clipboardData.items)
      .filter((i) => i.type.startsWith("image/"))
      .map((i) => i.getAsFile())
      .filter((f): f is File => !!f);

    if (!files.length) return;
    e.preventDefault();
    loadFiles(files, true);
  }

  function removePreview(id: string) {
    setPreviews((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return prev.filter((p) => p.id !== id);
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

  const dialogShell =
    "flex max-h-[min(92dvh,880px)] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 " +
    "top-[max(0.75rem,env(safe-area-inset-top))] translate-y-0 " +
    "sm:top-1/2 sm:-translate-y-1/2 sm:max-w-2xl";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(buttonVariants({ variant: "outline" }), triggerClassName)}
        >
          <ImageUp className="size-4 shrink-0" />
          <span>{triggerLabel}</span>
        </DialogTrigger>
      ) : null}
      <DialogContent
        className={dialogShell}
        onPaste={handlePaste}
        showCloseButton
      >
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-4 pr-12 text-left">
          <DialogTitle>Importar desde captura</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed sm:text-sm">
            Subí fotos o pegá (Ctrl+V). Confirmá los pedidos antes de crear.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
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
                <SelectTrigger className="h-11 w-full">
                  <SelectValue placeholder="Seleccionar cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((c) => (
                    <SelectItem key={c.id} value={c.id} label={c.nombre}>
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
            multiple
            onChange={handleFileChange}
            disabled={busy}
            className="block w-full max-w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-60"
          />

          {previews.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {previews.map((p) => (
                <div
                  key={p.id}
                  className="relative w-24 shrink-0 overflow-hidden rounded-lg border bg-muted/30"
                >
                  <Image
                    src={p.url}
                    alt={p.name}
                    width={96}
                    height={96}
                    unoptimized
                    className="h-20 w-full object-cover"
                  />
                  <p className="truncate px-1 py-0.5 text-[10px] text-muted-foreground">
                    {p.name}
                  </p>
                  {!busy && (
                    <button
                      type="button"
                      className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                      onClick={() => removePreview(p.id)}
                      aria-label="Quitar"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {extracting && (
            <p className="text-sm text-muted-foreground">
              {progress
                ? `Leyendo capturas ${progress.done}/${progress.total}...`
                : "Leyendo capturas..."}
            </p>
          )}

          {rows.length > 0 && !extracting ? (
            <ul className="space-y-3">
              {rows.map((row, i) => (
                <li
                  key={i}
                  className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Pedido {i + 1}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-destructive"
                      onClick={() => removeRow(i)}
                    >
                      Quitar
                    </Button>
                  </div>
                  <Input
                    value={row.numeroPedido ?? ""}
                    onChange={(e) =>
                      updateRow(i, { numeroPedido: e.target.value })
                    }
                    placeholder="Nº pedido"
                    className="h-10"
                  />
                  <Input
                    value={row.destinatario}
                    onChange={(e) =>
                      updateRow(i, { destinatario: e.target.value })
                    }
                    placeholder="Destinatario"
                    className="h-10"
                  />
                  <Input
                    value={row.telefono ?? ""}
                    onChange={(e) =>
                      updateRow(i, { telefono: e.target.value })
                    }
                    placeholder="Teléfono"
                    className="h-10"
                  />
                  <Input
                    value={row.direccion}
                    onChange={(e) =>
                      updateRow(i, { direccion: e.target.value })
                    }
                    placeholder="Dirección"
                    className="h-10"
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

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
              (!onImport &&
                !fixedClienteId &&
                (!clienteId || clientes.length === 0))
            }
          >
            {importing ? "Creando..." : `Confirmar (${rows.length})`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
