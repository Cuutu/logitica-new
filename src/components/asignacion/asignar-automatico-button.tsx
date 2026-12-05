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
import {
  ESTADO_POR_ASIGNAR,
  envioDetailHref,
  sinUbicacionHref,
} from "@/app/admin/envios/filtros";
import { DiaPlanToggle } from "@/components/asignacion/dia-plan-toggle";
import { diaPlanFrase, type DiaPlan } from "@/lib/asignacion/dia-plan";

/** Aviso para el operador: envíos que no se pudieron ubicar en el mapa. */
function SinUbicacionAviso({ ids }: { ids: string[] }) {
  const n = ids.length;
  if (n === 0) return null;
  const href =
    n === 1
      ? envioDetailHref(ids[0]!)
      : sinUbicacionHref({ estado: ESTADO_POR_ASIGNAR });
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2.5 text-sm">
      <p className="font-medium text-amber-900 dark:text-amber-200">
        {n === 1
          ? "1 envío sin ubicación en el mapa"
          : `${n} envíos sin ubicación en el mapa`}
      </p>
      <p className="mt-0.5 text-muted-foreground">
        No pudimos ubicar {n === 1 ? "su dirección" : "sus direcciones"}, así
        que {n === 1 ? "queda" : "quedan"} afuera de la asignación automática.
        Corregí la dirección o marcá el punto a mano y volvé a intentar.
      </p>
      <Link
        href={href}
        className="mt-1 inline-flex font-medium text-primary hover:underline"
      >
        {n === 1 ? "Ver el envío" : "Ver envíos sin ubicación"}
      </Link>
    </div>
  );
}

export function AsignarAutomaticoButton({
  envioIds,
  variant = "outline",
  size = "sm",
  label = "Asignar automático",
  icon,
  className,
  defaultDia = "hoy",
}: {
  envioIds?: string[];
  variant?: "outline" | "default" | "secondary" | "ghost";
  size?: "sm" | "default";
  label?: string;
  icon?: ReactNode;
  className?: string;
  /** Día preseleccionado (p. ej. Rutas → Mañana). Se puede cambiar en el preview. */
  defaultDia?: DiaPlan;
}) {
  const { canWrite } = useAdminPanel();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewAsignacionView | null>(null);
  const [dia, setDia] = useState<DiaPlan>(defaultDia);
  const [pending, startTransition] = useTransition();

  if (!canWrite) return null;

  /** La carga de cada chofer depende del día → recalcular al cambiarlo. */
  function cargarPreview(diaPreview: DiaPlan) {
    startTransition(async () => {
      const result = await previewAsignacionPorReglas({
        envioIds: envioIds && envioIds.length > 0 ? envioIds : undefined,
        dia: diaPreview,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setDia(diaPreview);
      setPreview(result.preview);
      setOpen(true);
    });
  }

  function openPreview() {
    cargarPreview(defaultDia);
  }

  function confirmar() {
    if (!preview || preview.asignaciones.length === 0) return;
    startTransition(async () => {
      const result = await aplicarAsignacionPorReglas({
        asignaciones: preview.asignaciones.map((a) => ({
          choferId: a.choferId,
          envioIds: a.envioIds,
        })),
        dia: preview.dia,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${result.count} envío${result.count === 1 ? "" : "s"} asignado${result.count === 1 ? "" : "s"}${preview.dia === "manana" ? ` para ${diaPlanFrase("manana")}` : ""}`,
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
            <DialogTitle>Asignación automática</DialogTitle>
            <DialogDescription>
              Se suman a la ruta de {diaPlanFrase(dia)} de cada chofer. Revisá y
              confirmá: los envíos sin ubicación en el mapa o fuera de los
              territorios quedan afuera.
            </DialogDescription>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs font-medium text-muted-foreground">
                ¿Para qué día?
              </span>
              <DiaPlanToggle
                value={dia}
                disabled={pending}
                onChange={(d) => {
                  if (d !== dia) cargarPreview(d);
                }}
              />
            </div>
          </DialogHeader>

          {preview ? (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {preview.asignaciones.length === 0 ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Nada para asignar.</p>
                  {preview.sinZona.length > 0 ? (
                    <SinUbicacionAviso ids={preview.sinZona} />
                  ) : null}
                  {preview.sinRegla.length > 0 ? (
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
                  ) : preview.sinZona.length === 0 ? (
                    <p>
                      <Link
                        href="/admin/asignacion"
                        className="font-medium text-primary hover:underline"
                      >
                        Configurar reglas
                      </Link>
                    </p>
                  ) : null}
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

              {preview.asignaciones.length > 0 ? (
                <SinUbicacionAviso ids={preview.sinZona} />
              ) : null}

              {(preview.sinRegla.length > 0 || preview.overlap > 0) &&
              preview.asignaciones.length > 0 ? (
                <p className="text-xs text-muted-foreground">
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
