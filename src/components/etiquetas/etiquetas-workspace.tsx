"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Printer, Tag, Eye } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EtiquetaPreviewFrame } from "@/components/etiquetas/etiqueta-preview-frame";
import { getEtiquetaPreview } from "@/app/admin/etiquetas/actions";
import { buildEtiquetasPrintUrl } from "@/lib/etiquetas/urls";
import {
  LABEL_FORMATS,
  type LabelFormatId,
  type LabelEnvio,
  DEFAULT_LABEL_OPTIONS,
} from "@/lib/etiquetas/types";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";

export type EtiquetaEnvioRow = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  estado: EstadoEnvio;
  orden: number | null;
  cliente: { nombre: string };
};

const formatItems = Object.values(LABEL_FORMATS).map((f) => ({
  value: f.id,
  label: f.label,
}));

export function EtiquetasWorkspace({ envios }: { envios: EtiquetaEnvioRow[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [formato, setFormato] = useState<LabelFormatId>("10x10");
  const [options, setOptions] = useState(DEFAULT_LABEL_OPTIONS);
  const [preview, setPreview] = useState<LabelEnvio | null>(null);
  const [previewPending, startPreview] = useTransition();

  const selectedIds = useMemo(() => [...selected], [selected]);
  const allSelected = envios.length > 0 && selected.size === envios.length;

  const printOptions = {
    showCliente: options.showCliente,
    showNotas: options.showNotas,
    showOrden: options.showOrden,
    showVentana: options.showVentana,
    showChofer: options.showChofer,
  };

  const printUrl =
    selectedIds.length > 0
      ? buildEtiquetasPrintUrl({
          ids: selectedIds,
          formato,
          options: printOptions,
        })
      : null;

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(envios.map((e) => e.id)) : new Set());
    setPreview(null);
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setPreview(null);
  }

  function loadPreview() {
    const id = selectedIds[0];
    if (!id) {
      toast.error("Seleccioná al menos un envío");
      return;
    }
    startPreview(async () => {
      const label = await getEtiquetaPreview(id);
      if (!label) {
        toast.error("No se pudo cargar vista previa");
        return;
      }
      setPreview(label);
    });
  }

  async function downloadPdfDirect() {
    if (!selectedIds.length) {
      toast.error("Seleccioná envíos");
      return;
    }

    const res = await fetch("/api/admin/etiquetas/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: selectedIds,
        formato,
        options: printOptions,
      }),
    });

    if (!res.ok) {
      toast.error("Error al generar PDF");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `etiquetas-${formato}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("PDF descargado");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="surface-card flex flex-wrap items-end gap-4 p-4">
          <div className="min-w-[200px] flex-1 space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Formato
            </Label>
            <Select
              value={formato}
              onValueChange={(v) => v && setFormato(v as LabelFormatId)}
              items={formatItems}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {formatItems.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {LABEL_FORMATS[formato].description}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {(
              [
                ["showCliente", "Cliente"],
                ["showNotas", "Notas"],
                ["showOrden", "Nº parada"],
                ["showVentana", "Ventana horaria"],
                ["showChofer", "Chofer"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 text-sm"
              >
                <Checkbox
                  checked={options[key]}
                  onCheckedChange={(c) =>
                    setOptions((o) => ({ ...o, [key]: c === true }))
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selectedIds.length || previewPending}
            onClick={loadPreview}
          >
            <Eye className="mr-1 size-4" />
            Vista previa
          </Button>
          {printUrl && (
            <Link
              href={printUrl}
              target="_blank"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              <Printer className="mr-1 size-4" />
              Imprimir ({selectedIds.length})
            </Link>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!selectedIds.length}
            onClick={downloadPdfDirect}
          >
            <Tag className="mr-1 size-4" />
            PDF ({selectedIds.length})
          </Button>
        </div>

        <div className="surface-card overflow-hidden">
          {envios.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No hay envíos pendientes de imprimir
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(c) => toggleAll(c === true)}
                      aria-label="Seleccionar todos"
                    />
                  </TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Destinatario</TableHead>
                  <TableHead className="hidden md:table-cell">Cliente</TableHead>
                  <TableHead className="hidden lg:table-cell">Dirección</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {envios.map((envio, i) => (
                  <TableRow
                    key={envio.id}
                    className={i % 2 === 0 ? "bg-background" : "bg-muted/20"}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selected.has(envio.id)}
                        onCheckedChange={(c) =>
                          toggleOne(envio.id, c === true)
                        }
                        aria-label={`Seleccionar ${envio.destinatario}`}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {envio.codigo.slice(0, 8)}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{envio.destinatario}</p>
                      {envio.orden != null && (
                        <p className="text-xs text-muted-foreground">
                          Parada #{envio.orden}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {envio.cliente.nombre}
                    </TableCell>
                    <TableCell className="hidden max-w-[200px] truncate lg:table-cell">
                      {envio.direccion}
                    </TableCell>
                    <TableCell>
                      <EstadoBadge estado={envio.estado} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Vista previa
        </h2>
        {preview ? (
          <EtiquetaPreviewFrame
            formatId={formato}
            envio={preview}
            options={options}
          />
        ) : (
          <div className="surface-muted flex min-h-[200px] flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {previewPending
              ? "Generando preview..."
              : "Seleccioná envíos y tocá Vista previa"}
          </div>
        )}

        <div className="surface-card space-y-2 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">Formatos</p>
          <ul className="space-y-1.5">
            <li>
              <strong>10×10 / 10×15:</strong> impresora térmica, 1 etiqueta por
              hoja
            </li>
            <li>
              <strong>A4 grilla:</strong> láser/inkjet, varias etiquetas con
              líneas de corte
            </li>
            <li>Código de barras Code128 + QR de seguimiento en cada una</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
