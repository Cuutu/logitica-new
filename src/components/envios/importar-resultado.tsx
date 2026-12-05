"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Loader2, MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { estadoUbicacionEnvios } from "@/app/admin/envios/actions";
import { sinUbicacionHref } from "@/app/admin/envios/filtros";
import {
  IMPORT_PROBLEMA_LABEL,
  problemasToCsv,
  type ImportProblema,
} from "@/lib/import-duplicados";
import { cn } from "@/lib/utils";

export type ImportResultadoView = {
  created: number;
  /** Ids creados (admin): para seguir el geocoding en segundo plano. */
  createdIds: string[];
  problemas: ImportProblema[];
};

type EstadoUbicacion = {
  total: number;
  sinUbicacion: number;
  terminado: boolean;
};

const POLL_MS = 4000;
const MAX_INTENTOS = 30;
/** Sin cambios en N consultas seguidas = el geocoding ya no avanza. */
const ESTABLE_TRAS = 4;

/** Sigue cuántos envíos importados quedaron sin coordenadas. */
function useUbicacionImport(ids: string[] | null): EstadoUbicacion | null {
  const [estado, setEstado] = useState<EstadoUbicacion | null>(null);

  useEffect(() => {
    if (!ids || ids.length === 0) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let intentos = 0;
    let estables = 0;
    let prev = -1;

    async function tick() {
      intentos++;
      try {
        const r = await estadoUbicacionEnvios(ids!);
        if (cancelled) return;
        estables = r.sinUbicacion === prev ? estables + 1 : 0;
        prev = r.sinUbicacion;
        const terminado =
          r.sinUbicacion === 0 ||
          estables >= ESTABLE_TRAS ||
          intentos >= MAX_INTENTOS;
        setEstado({ ...r, terminado });
        if (!terminado) timer = setTimeout(tick, POLL_MS);
      } catch {
        if (!cancelled) {
          setEstado((s) => (s ? { ...s, terminado: true } : null));
        }
      }
    }

    timer = setTimeout(tick, 2500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [ids]);

  return estado;
}

function descargarCsv(problemas: ImportProblema[]) {
  const blob = new Blob([problemasToCsv(problemas)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "errores-importacion.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ImportarResultado({
  resultado,
  seguirUbicacion,
}: {
  resultado: ImportResultadoView;
  /** Admin: consultar geocoding en segundo plano y linkear al listado. */
  seguirUbicacion: boolean;
}) {
  const { created, problemas } = resultado;
  const errores = problemas.filter((p) => p.tipo === "ERROR").length;
  const duplicados = problemas.length - errores;
  const ubicacion = useUbicacionImport(
    seguirUbicacion && created > 0 ? resultado.createdIds : null,
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-muted/20 px-4 py-3">
        <p className="flex items-center gap-2 font-semibold">
          {created > 0 ? (
            <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
          ) : null}
          {created === 0
            ? "No se importó ningún envío"
            : `${created} envío${created === 1 ? "" : "s"} importado${created === 1 ? "" : "s"}`}
        </p>
        {problemas.length > 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              errores ? `${errores} fila${errores === 1 ? "" : "s"} con error` : null,
              duplicados
                ? `${duplicados} duplicado${duplicados === 1 ? "" : "s"} (no se cargaron)`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>

      {seguirUbicacion && created > 0 ? (
        <div className="rounded-xl border px-4 py-3 text-sm">
          {!ubicacion || !ubicacion.terminado ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Ubicando direcciones en el mapa…
              {ubicacion
                ? ` (${ubicacion.total - ubicacion.sinUbicacion} de ${ubicacion.total})`
                : ""}
            </p>
          ) : ubicacion.sinUbicacion === 0 ? (
            <p className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4" aria-hidden />
              Todas las direcciones quedaron ubicadas en el mapa.
            </p>
          ) : (
            <div className="space-y-1">
              <p className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-400">
                <MapPinOff className="size-4" aria-hidden />
                {ubicacion.sinUbicacion} sin ubicación
              </p>
              <p className="text-muted-foreground">
                No pudimos ubicar{" "}
                {ubicacion.sinUbicacion === 1 ? "esa dirección" : "esas direcciones"}{" "}
                en el mapa: no entran en la asignación automática ni en la
                optimización de rutas. Corregí la dirección o marcá el punto a
                mano desde el detalle del envío.
              </p>
              <Link
                href={sinUbicacionHref({ fecha: "hoy" })}
                className="inline-flex font-medium text-primary hover:underline"
              >
                Ver envíos sin ubicación
              </Link>
            </div>
          )}
        </div>
      ) : null}

      {problemas.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Filas que no se cargaron</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => descargarCsv(problemas)}
            >
              <Download className="size-4" aria-hidden />
              Descargar errores (CSV)
            </Button>
          </div>
          <ul className="max-h-[min(40dvh,320px)] divide-y overflow-y-auto rounded-xl border">
            {problemas.map((p, i) => (
              <li key={`${p.fila}-${i}`} className="flex gap-3 px-3 py-2 text-sm">
                <span className="w-14 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                  {p.fila ? `Fila ${p.fila}` : "—"}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "mr-2 inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                      p.tipo === "DUPLICADO"
                        ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                        : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {IMPORT_PROBLEMA_LABEL[p.tipo]}
                  </span>
                  {p.motivo}
                  {p.destinatario ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.destinatario}
                      {p.direccion ? ` · ${p.direccion}` : ""}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
