"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  aplicarAsignacionPorReglas,
  previewAsignacionPorReglas,
  type PreviewAsignacionView,
} from "@/app/admin/asignacion/actions";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { cn } from "@/lib/utils";

export function AsignarAutomaticoButton({
  envioIds,
  variant = "outline",
  size = "sm",
  label = "Asignar automático",
  icon,
  className,
}: {
  envioIds?: string[];
  variant?: "outline" | "default" | "secondary" | "ghost";
  size?: "sm" | "default";
  label?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const { canWrite } = useAdminPanel();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewAsignacionView | null>(null);
  const [pending, startTransition] = useTransition();

  if (!canWrite) return null;

  function openPreview() {
    startTransition(async () => {
      const result = await previewAsignacionPorReglas({
        envioIds: envioIds && envioIds.length > 0 ? envioIds : undefined,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setPreview(result.preview);
      setOpen(true);
    });
  }

  function confirmar() {
    if (!preview || preview.asignaciones.length === 0) return;
    startTransition(async () => {
      const result = await aplicarAsignacionPorReglas({
        asignaciones: preview.asignaciones.map((a) => ({
          choferId: a.choferId,
          envioIds: a.envioIds,
        })),
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${result.count} envío${result.count === 1 ? "" : "s"} asignado${result.count === 1 ? "" : "s"}`,
      );
      if (result.partialErrors?.length) {
        toast.message(result.partialErrors[0]);
      }
      setOpen(false);
      setPreview(null);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={pending}
        onClick={openPreview}
        className={cn(className)}
      >
        {pending && !open ? (
          "Geocodificando…"
        ) : (
          <>
            {icon}
            {label}
          </>
        )}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[min(85dvh,560px)] overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="border-b px-4 py-4 pr-12 text-left">
            <DialogTitle>Preview asignación</DialogTitle>
            <DialogDescription>
              Revisá y confirmá. Sin GPS o fuera de territorio = quedan afuera.
            </DialogDescription>
          </DialogHeader>

          {preview ? (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {preview.asignaciones.length === 0 ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Nada para asignar.</p>
                  {preview.sinZona.length > 0 ? (
                    <p>
                      {preview.sinZona.length} envío
                      {preview.sinZona.length === 1 ? "" : "s"} sin ubicación
                      GPS (no se pudo geocodificar la dirección). Revisá las
                      direcciones o configurá{" "}
                      <code className="text-[11px]">GOOGLE_MAPS_API_KEY</code>.
                    </p>
                  ) : preview.sinRegla.length > 0 ? (
                    <p>
                      {preview.sinRegla.length} fuera de los territorios
                      dibujados.{" "}
                      <Link
                        href="/admin/asignacion"
                        className="font-medium text-primary hover:underline"
                      >
                        Ajustar reglas
                      </Link>
                    </p>
                  ) : (
                    <p>
                      <Link
                        href="/admin/asignacion"
                        className="font-medium text-primary hover:underline"
                      >
                        Configurar reglas
                      </Link>
                    </p>
                  )}
                </div>
              ) : (
                <ul className="space-y-2">
                  {preview.asignaciones.map((a) => (
                    <li
                      key={a.choferId}
                      className="flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm"
                    >
                      <span className="font-medium">{a.choferNombre}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {a.count} envío{a.count === 1 ? "" : "s"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {(preview.sinZona.length > 0 ||
                preview.sinRegla.length > 0 ||
                preview.overlap > 0) &&
              preview.asignaciones.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {preview.sinZona.length > 0
                    ? `${preview.sinZona.length} sin coordenadas. `
                    : ""}
                  {preview.sinRegla.length > 0
                    ? `${preview.sinRegla.length} fuera de territorios. `
                    : ""}
                  {preview.overlap > 0
                    ? `${preview.overlap} en zona compartida (menos carga).`
                    : ""}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex gap-2 border-t p-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={pending || !preview?.totalAsignables}
              onClick={confirmar}
            >
              {pending ? "Asignando…" : `Confirmar (${preview?.totalAsignables ?? 0})`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
