"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronDown,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Store,
} from "lucide-react";
import { TrackingStepper } from "@/components/seguimiento/tracking-stepper";
import { SeguimientoMapaPanel } from "@/components/seguimiento/seguimiento-mapa";
import { SEGUIMIENTO_STATUS_COPY } from "@/lib/seguimiento-copy";
import {
  fallidoDetalleConTienda,
  type TiendaPublica,
} from "@/lib/seguimiento-tienda";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import type { SeguimientoLiveData } from "@/lib/seguimiento-types";
import { LANDING } from "@/lib/landing";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

/** "recién" / "hace 3 min" / "hace 2 h" desde el último dato real. */
function haceCuanto(iso: string) {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return "recién";
  const min = Math.floor(sec / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

function statusDetail(data: SeguimientoLiveData) {
  if (data.estado === "FALLIDO") return fallidoDetalleConTienda(data.tienda);
  return SEGUIMIENTO_STATUS_COPY[data.estado].detail;
}

function StatusBlock({
  data,
  compact,
}: {
  data: SeguimientoLiveData;
  compact?: boolean;
}) {
  const status = SEGUIMIENTO_STATUS_COPY[data.estado];
  const detail = statusDetail(data);

  return (
    <div className={cn(compact ? "space-y-1.5" : "space-y-2")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full bg-[#05BA75]/18 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#05BA75]">
          {status.label}
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-[10px] text-white/40"
          suppressHydrationWarning
        >
          {data.enVivo ? (
            <>
              <span className="size-1.5 rounded-full bg-[#05BA75] motion-safe:animate-pulse" />
              En vivo · actualizado {haceCuanto(data.updatedAt)}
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
        <p className="text-sm text-white/55">{detail}</p>
      ) : (
        <p className="line-clamp-2 text-xs text-white/50">{detail}</p>
      )}
      {data.motivoFallido ? (
        <p className={cn("text-white/70", compact ? "text-xs" : "text-sm")}>
          Motivo: {data.motivoFallido}
        </p>
      ) : null}
      {data.entregaEstimada ? (
        <p
          className={cn(
            "flex items-start gap-1.5 text-white/70",
            compact ? "text-xs" : "text-sm",
          )}
        >
          <Clock
            className={cn(
              "mt-0.5 shrink-0 text-[#05BA75]/80",
              compact ? "size-3.5" : "size-4",
            )}
            aria-hidden
          />
          <span>
            <span className="text-white/45">Entrega estimada: </span>
            {data.entregaEstimada}
          </span>
        </p>
      ) : null}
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

function TiendaCard({
  tienda,
  destacar,
}: {
  tienda: TiendaPublica;
  /** FALLIDO: invita a contactar a la tienda. */
  destacar: boolean;
}) {
  const acciones = [
    tienda.whatsappUrl
      ? {
          href: tienda.whatsappUrl,
          label: "WhatsApp",
          icon: MessageCircle,
          external: true,
        }
      : null,
    tienda.telUrl
      ? { href: tienda.telUrl, label: "Llamar", icon: Phone, external: false }
      : null,
    tienda.mailtoUrl
      ? { href: tienda.mailtoUrl, label: "Email", icon: Mail, external: false }
      : null,
  ].filter((a): a is NonNullable<typeof a> => a != null);

  return (
    <section
      className={cn(
        "tukit-enter shrink-0 rounded-2xl border px-3.5 py-3 backdrop-blur-xl",
        destacar
          ? "border-red-400/25 bg-red-500/[0.07]"
          : "border-white/12 bg-white/[0.05]",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/12 bg-white/[0.06]">
          {tienda.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tienda.logoUrl}
              alt={`Logo de ${tienda.nombre}`}
              className="size-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Store className="size-4 text-white/50" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
            {destacar ? "Contactá a la tienda" : "Tu pedido de"}
          </p>
          <p className="truncate tukit-display text-base font-semibold tracking-tight text-white">
            {tienda.nombre}
          </p>
        </div>
      </div>
      {acciones.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {acciones.map((a) => (
            <a
              key={a.label}
              href={a.href}
              {...(a.external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white/85 transition-colors hover:border-[#05BA75]/50 hover:text-white"
            >
              <a.icon className="size-3.5 text-[#05BA75]" aria-hidden />
              {a.label}
            </a>
          ))}
        </div>
      ) : null}
    </section>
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

  // En estados finales (ENTREGADO, FALLIDO, CANCELADO) no se consulta más.
  const enVivo = data.enVivo;
  useEffect(() => {
    if (!enVivo) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void poll();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [poll, enVivo]);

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
            overlay={<StatusBlock data={data} compact />}
          />
        ) : (
          <section className="tukit-enter shrink-0 rounded-[1.35rem] border border-[#05BA75]/28 bg-[#05BA75]/10 p-3.5 backdrop-blur-xl">
            <StatusBlock data={data} />
            {data.estado === "ENTREGADO" || data.estado === "FALLIDO" ? (
              <p className="mt-3 text-center text-[11px] text-white/40">
                {data.estado === "ENTREGADO"
                  ? "Entrega completada — mapa en vivo ya no disponible"
                  : "Ubicación en vivo no disponible"}
              </p>
            ) : null}
          </section>
        )}

        {data.tienda && data.estado === "FALLIDO" ? (
          <TiendaCard tienda={data.tienda} destacar />
        ) : null}

        <section className="tukit-enter shrink-0 rounded-2xl border border-white/12 bg-white/[0.05] px-3 py-3 backdrop-blur-xl">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
              Progreso
            </h2>
            <p className="font-mono text-[10px] tracking-wide text-white/28">
              #{formatNumeroEnvio(data.codigo)}
            </p>
          </div>
          <TrackingStepper
            estadoActual={data.estado}
            detail={data.estado === "FALLIDO" ? statusDetail(data) : undefined}
          />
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
                  Faltan{" "}
                  <span className="tabular-nums text-[#05BA75]">
                    {data.cola.enviosAntes}
                  </span>{" "}
                  pedido{data.cola.enviosAntes === 1 ? "" : "s"} para que llegue
                  el tuyo
                </p>
              </>
            )}
          </section>
        ) : null}

        {data.tienda && data.estado !== "FALLIDO" ? (
          <TiendaCard tienda={data.tienda} destacar={false} />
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
                    <p className="text-sm font-medium text-white/85">{ev.titulo}</p>
                    <p className="text-[11px] text-white/40">
                      {new Intl.DateTimeFormat("es-AR", {
                        timeZone: "America/Argentina/Buenos_Aires",
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(ev.createdAt))}
                      {ev.detalle ? ` · ${ev.detalle}` : ""}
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
