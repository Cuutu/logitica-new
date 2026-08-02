"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, MapPin } from "lucide-react";
import { TrackingStepper } from "@/components/seguimiento/tracking-stepper";
import { SeguimientoMapaPanel } from "@/components/seguimiento/seguimiento-mapa";
import { SEGUIMIENTO_STATUS_COPY } from "@/lib/seguimiento-copy";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import type { SeguimientoLiveData } from "@/lib/live-types";
import { LANDING } from "@/lib/landing";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

function timeAgo(iso: string) {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 10) return "en vivo";
  if (sec < 60) return `hace ${sec}s`;
  return `hace ${Math.floor(sec / 60)} min`;
}

function StatusBlock({
  data,
  live,
  compact,
}: {
  data: SeguimientoLiveData;
  live: boolean;
  compact?: boolean;
}) {
  const status = SEGUIMIENTO_STATUS_COPY[data.estado];

  return (
    <div className={cn(compact ? "space-y-1.5" : "space-y-2")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full bg-[#05BA75]/18 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#05BA75]">
          {status.label}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-white/40">
          {live ? (
            <>
              <span className="size-1.5 rounded-full bg-[#05BA75] motion-safe:animate-pulse" />
              {timeAgo(data.updatedAt)}
            </>
          ) : (
            "Actualización final"
          )}
        </span>
      </div>
      <p
        className={cn(
          "tukit-display font-semibold tracking-tight text-white",
          compact ? "text-lg leading-tight" : "text-xl",
        )}
      >
        {data.destinatario}
      </p>
      {!compact ? (
        <p className="text-sm text-white/55">{status.detail}</p>
      ) : (
        <p className="line-clamp-2 text-xs text-white/50">{status.detail}</p>
      )}
      {data.direccion ? (
        <p
          className={cn(
            "flex items-start gap-1.5 text-white/70",
            compact
              ? "border-t border-white/10 pt-2 text-xs"
              : "mt-1 border-t border-white/10 pt-3 text-sm",
          )}
        >
          <MapPin
            className={cn(
              "mt-0.5 shrink-0 text-[#05BA75]/80",
              compact ? "size-3.5" : "size-4",
            )}
            aria-hidden
          />
          <span className={compact ? "line-clamp-2" : undefined}>
            {data.direccion}
          </span>
        </p>
      ) : null}
    </div>
  );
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
      toast.success(SEGUIMIENTO_STATUS_COPY[json.estado].label);
      prevEstado.current = json.estado;
    }
  }, [codigo]);

  useEffect(() => {
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  const live =
    data.estado !== "ENTREGADO" &&
    data.estado !== "FALLIDO" &&
    data.estado !== "REPROGRAMADO";

  const hasMap = !!data.mapa;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
      <header className="tukit-enter mb-2.5 flex shrink-0 items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 transition-opacity hover:opacity-90"
          aria-label="tukit.app"
        >
          <Image
            src="/brand/tukit-mark.png"
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-full"
            priority
          />
          <span className="tukit-display text-sm font-semibold tracking-tight">
            {LANDING.displayName}
          </span>
        </Link>
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
          Seguimiento
        </p>
      </header>

      <main className="flex flex-1 flex-col gap-2.5">
        {hasMap ? (
          <SeguimientoMapaPanel
            mapa={data.mapa!}
            className="tukit-enter"
            overlay={<StatusBlock data={data} live={live} compact />}
          />
        ) : (
          <section className="tukit-enter shrink-0 rounded-[1.35rem] border border-[#05BA75]/28 bg-[#05BA75]/10 p-3.5 backdrop-blur-xl">
            <StatusBlock data={data} live={live} />
            {data.estado === "ENTREGADO" || data.estado === "FALLIDO" ? (
              <p className="mt-3 text-center text-[11px] text-white/40">
                {data.estado === "ENTREGADO"
                  ? "Entrega completada — mapa en vivo ya no disponible"
                  : "Ubicación en vivo no disponible"}
              </p>
            ) : null}
          </section>
        )}

        <section className="tukit-enter shrink-0 rounded-2xl border border-white/12 bg-white/[0.05] px-3 py-3 backdrop-blur-xl">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
              Progreso
            </h2>
            <p className="font-mono text-[10px] tracking-wide text-white/28">
              #{formatNumeroEnvio(data.codigo)}
            </p>
          </div>
          <TrackingStepper estadoActual={data.estado} />
        </section>

        {data.cola ? (
          <section
            className="tukit-enter shrink-0 rounded-2xl border border-[#05BA75]/25 bg-[#05BA75]/10 px-3.5 py-3 backdrop-blur-xl"
            aria-live="polite"
          >
            {data.cola.enviosAntes === 0 ? (
              <>
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#05BA75]/80">
                  En cola
                </p>
                <p className="mt-1 tukit-display text-lg font-semibold tracking-tight text-white">
                  Tu pedido es el próximo
                </p>
                <p className="mt-0.5 text-xs text-white/50">
                  El repartidor va hacia tu dirección.
                </p>
              </>
            ) : (
              <>
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#05BA75]/80">
                  En cola
                </p>
                <p className="mt-1 tukit-display text-lg font-semibold tracking-tight text-white">
                  <span className="tabular-nums text-[#05BA75]">
                    {data.cola.enviosAntes}
                  </span>{" "}
                  envío{data.cola.enviosAntes === 1 ? "" : "s"} antes del tuyo
                </p>
                <p className="mt-0.5 text-xs text-white/50">
                  De {data.cola.totalPendientes} pendiente
                  {data.cola.totalPendientes === 1 ? "" : "s"} en la ruta
                </p>
              </>
            )}
          </section>
        ) : null}

        {data.eventos.length > 0 ? (
          <details className="tukit-enter group shrink-0 rounded-2xl border border-white/12 bg-white/[0.05] backdrop-blur-xl">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-white/35 [&::-webkit-details-marker]:hidden">
              <span>
                Historial
                <span className="ml-1.5 normal-case tracking-normal text-white/25">
                  ({data.eventos.length})
                </span>
              </span>
              <ChevronDown
                className="size-3.5 text-white/35 transition-transform duration-200 group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <ol className="max-h-[30dvh] space-y-3 overflow-y-auto border-t border-white/[0.06] px-3 py-3">
              {data.eventos.map((ev) => (
                <li key={ev.id} className="flex gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#05BA75]/80" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white/85">
                      {ESTADO_ENVIO_LABELS[ev.estado]}
                    </p>
                    <p className="text-[11px] text-white/40">
                      {new Intl.DateTimeFormat("es-AR", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(ev.createdAt))}
                      {ev.nota ? ` · ${ev.nota}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </main>

      <footer className="mt-2.5 shrink-0 text-center">
        <p className="text-[10px] text-white/28">
          Potenciado por{" "}
          <Link
            href="/"
            className="text-white/45 underline-offset-2 hover:text-[#05BA75] hover:underline"
          >
            {LANDING.displayName}
          </Link>
        </p>
      </footer>
    </div>
  );
}
