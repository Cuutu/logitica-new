"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Package } from "lucide-react";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { TrackingStepper } from "@/components/seguimiento/tracking-stepper";
import { SeguimientoMapaPanel } from "@/components/seguimiento/seguimiento-mapa";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import type { SeguimientoLiveData } from "@/lib/live-types";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

function timeAgo(iso: string) {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 10) return "actualizado ahora";
  if (sec < 60) return `actualizado hace ${sec}s`;
  return `actualizado hace ${Math.floor(sec / 60)}m`;
}

export function SeguimientoLive({
  codigo,
  initial,
}: {
  codigo: string;
  initial: SeguimientoLiveData;
}) {
  const [data, setData] = useState(initial);
  const prevEstado = useRef(initial.estado);

  const poll = useCallback(async () => {
    const res = await fetch(`/api/seguimiento/${codigo}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as SeguimientoLiveData;
    setData(json);

    if (json.estado !== prevEstado.current) {
      toast.success(`Estado: ${ESTADO_ENVIO_LABELS[json.estado]}`);
      prevEstado.current = json.estado;
    }
  }, [codigo]);

  useEffect(() => {
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/50 to-background">
      <div className="mx-auto max-w-md px-4 py-8">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <Package className="size-6" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            Seguimiento de envío
          </p>
          <h1 className="mt-1 text-xl font-semibold">{data.destinatario}</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {data.codigo}
          </p>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 animate-pulse rounded-full bg-green-500" />
            {timeAgo(data.updatedAt)}
          </p>
        </header>

        <div className="surface-card mb-4 p-5">
          <p className="mb-4 text-center text-sm text-muted-foreground">
            Progreso del envío
          </p>
          <TrackingStepper estadoActual={data.estado} />
          <div className="mt-5 flex justify-center">
            <EstadoBadge estado={data.estado} />
          </div>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {ESTADO_ENVIO_LABELS[data.estado]}
          </p>
        </div>

        {data.mapa ? (
          <SeguimientoMapaPanel mapa={data.mapa} />
        ) : data.estado === "ENTREGADO" || data.estado === "FALLIDO" ? (
          <div className="surface-muted mb-4 rounded-xl p-4 text-center text-sm text-muted-foreground">
            {data.estado === "ENTREGADO"
              ? "Entrega completada — ubicación en vivo ya no disponible"
              : "Incidencia registrada — ubicación en vivo no disponible"}
          </div>
        ) : null}

        <div className="surface-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Historial</h2>
          {data.eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aún no hay actualizaciones.
            </p>
          ) : (
            <ol className="space-y-4">
              {data.eventos.map((ev) => {
                const style = ESTADO_ENVIO_STYLE[ev.estado as EstadoEnvio];
                return (
                  <li key={ev.id} className="flex gap-3">
                    <span
                      className={cn(
                        "mt-1.5 size-2.5 shrink-0 rounded-full",
                        style.dot,
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">
                        {ESTADO_ENVIO_LABELS[ev.estado]}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Intl.DateTimeFormat("es-AR", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        }).format(new Date(ev.createdAt))}
                      </p>
                      {ev.nota && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {ev.nota}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Reparto — logística última milla
        </p>
      </div>
    </div>
  );
}
