"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ESTADO_ENVIO_STYLE } from "@/lib/constants";
import {
  CLIENTE_VISTA_INFO,
  type ClienteVista,
} from "@/lib/cliente-envios-filtros";
import { cn } from "@/lib/utils";

/**
 * Muestra el filtro "del día" que viene de las tarjetas del inicio
 * (sin ruta / en ruta / entregados / fallidos) y deja cambiar el día.
 */
export function ClienteEnviosVistaBar({
  basePath,
  vista,
  fecha,
}: {
  basePath: string;
  vista: ClienteVista;
  /** YYYY-MM-DD (AR) */
  fecha: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const info = CLIENTE_VISTA_INFO[vista];
  const style = ESTADO_ENVIO_STYLE[info.color];

  function hrefWith(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    params.delete("page");
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <div className="surface-card flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
      <div className="min-w-0 space-y-0.5">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className={cn("size-2 shrink-0 rounded-full", style.dot)} />
          {info.label}
          {info.usaFecha ? null : (
            <span className="font-normal text-muted-foreground">
              · cualquier fecha de carga
            </span>
          )}
        </p>
        <p className="text-xs text-muted-foreground">{info.hint}</p>
      </div>
      <div className="flex items-end gap-2">
        {info.usaFecha ? (
          <div className="space-y-1">
            <Label htmlFor="vista-fecha" className="text-xs">
              Día
            </Label>
            <Input
              id="vista-fecha"
              type="date"
              value={fecha}
              disabled={pending}
              className="h-9 w-[160px] bg-background"
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                startTransition(() => {
                  router.push(hrefWith({ fecha: value }));
                });
              }}
            />
          </div>
        ) : null}
        <Link
          href={hrefWith({ vista: null, fecha: null })}
          className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-3.5" />
          Quitar filtro
        </Link>
      </div>
    </div>
  );
}
