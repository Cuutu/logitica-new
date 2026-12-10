"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  IdCard,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EstadoBadge } from "@/components/envios/estado-badge";
import {
  ParadaEntregarForm,
  type EntregaFormValues,
} from "@/components/chofer/parada-entregar-form";
import {
  ParadaFallarForm,
  type FalloFormValues,
} from "@/components/chofer/parada-fallar-form";
import {
  marcarEvento,
  postergarParada,
  uploadFotoEntrega,
} from "@/app/chofer/actions";
import {
  flushOfflineQueue,
  queueEntregaOffline,
  queueFalloOffline,
  shouldUseOfflineQueue,
} from "@/lib/chofer-offline/sync";
import { listPendingDeliveries } from "@/lib/chofer-offline/db";
import {
  choferNavUrl,
  choferPhoneHref,
  direccionConLocalidad,
  isBrowserOnline,
  isLikelyNetworkError,
} from "@/lib/chofer-offline/utils";
import { getDeliveryPosition } from "@/lib/chofer-offline/geolocation";
import { comprimirFoto } from "@/lib/chofer-offline/image";
import {
  OFFLINE_CHANGED_EVENT,
  type PendingDelivery,
} from "@/lib/chofer-offline/types";
import {
  dispatchLocalEstado,
  dispatchPostergadaLocal,
} from "@/lib/chofer-offline/route-cache";
import {
  isParadaCerrada,
  isParadaPostergada,
} from "@/lib/envio/paradas-chofer";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import {
  formatVentanaChofer,
  ventanaUrgencia,
  type VentanaUrgencia,
} from "@/lib/timezone-ar";

export type ParadaCardData = {
  id: string;
  destinatario: string;
  direccion: string;
  localidad?: string | null;
  lat?: number | null;
  lng?: number | null;
  telefono: string | null;
  estado: EstadoEnvio;
  /** Número fijo de la parada en la jornada. */
  numero: number | null;
  notasEntrega: string | null;
  ventanaDesde?: Date | string | null;
  ventanaHasta?: Date | string | null;
  clienteNombre?: string | null;
  numeroPedido?: string | null;
  postergadoAt?: Date | string | null;
  tipoOrigen?: "CLIENTE" | "PARTICULAR";
  pagador?: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio?: number | null;
  medioPagoPrevisto?: string | null;
  estadoCobro?: string | null;
};

type Registro =
  | { tipo: "entrega"; values: EntregaFormValues }
  | { tipo: "fallo"; values: FalloFormValues };

type Ubicacion = { lat: number; lng: number } | null;

const SIN_SENAL_POSTERGAR =
  "Sin señal: no se pudo dejar para más tarde. Probá de nuevo cuando tengas conexión.";

function asDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Excepción del servidor (no de red) → texto entendible. */
function errorAmigable(err: unknown): string {
  const msg = err instanceof Error ? err.message : "";
  if (
    !msg ||
    msg.includes("Server Components render") ||
    msg.includes("digest") ||
    msg.includes("omitted in production")
  ) {
    return "Error del servidor. Probá de nuevo en un momento.";
  }
  return msg;
}

function VentanaBanner({
  desde,
  hasta,
  terminado,
  compact,
}: {
  desde: Date | null;
  hasta: Date | null;
  terminado: boolean;
  compact?: boolean;
}) {
  const label = formatVentanaChofer(desde, hasta);
  if (!label || terminado) return null;

  const urgencia: VentanaUrgencia | null = ventanaUrgencia(hasta);
  if (!urgencia) return null;

  const copy =
    urgencia === "vencida"
      ? `Pasó la hora (${label}) — entregalo ahora o tocá “Reintentar más tarde”`
      : urgencia === "pronto"
        ? `¡Quedan pocos minutos! ${label}`
        : `Entregar ${label}`;

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-medium",
        compact && "px-2 py-1 text-xs",
        urgencia === "ok" && "bg-muted/60 text-foreground",
        urgencia === "pronto" &&
          "bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-100",
        urgencia === "vencida" &&
          "bg-red-100 text-red-950 dark:bg-red-500/20 dark:text-red-100",
      )}
    >
      <Clock className={cn("mt-0.5 shrink-0", compact ? "size-3.5" : "size-4")} />
      <span>{copy}</span>
    </div>
  );
}

function TiendaPedido({ parada, className }: { parada: ParadaCardData; className?: string }) {
  if (!parada.clienteNombre && !parada.numeroPedido) return null;
  return (
    <p className={cn("flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <Store className="size-3.5 shrink-0" />
      <span className="truncate">
        {parada.clienteNombre}
        {parada.clienteNombre && parada.numeroPedido ? " · " : ""}
        {parada.numeroPedido ? (
          <span className="font-mono font-medium text-foreground/80">
            Pedido {parada.numeroPedido}
          </span>
        ) : null}
      </span>
    </p>
  );
}

const ACCION_LINK =
  "interactive inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border bg-background px-3 text-sm font-semibold active:bg-muted";

export function ParadaCard({
  parada,
  rutaIniciada,
  isActive,
  collapsed,
  autoOpenEntrega,
  mostrarCobro = false,
}: {
  parada: ParadaCardData;
  rutaIniciada: boolean;
  isActive: boolean;
  collapsed: boolean;
  autoOpenEntrega?: boolean;
  /** Solo flujo de escaneo: formulario de cobro opcional (particular con cobro pendiente). */
  mostrarCobro?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modo, setModo] = useState<"none" | "entregar" | "fallar">("none");
  const [formError, setFormError] = useState<string | null>(null);
  const [cachedLoc, setCachedLoc] = useState<Ubicacion>(null);
  const [expanded, setExpanded] = useState(!collapsed);
  const [colaItem, setColaItem] = useState<PendingDelivery | null>(null);
  const [localTerminal, setLocalTerminal] = useState<EstadoEnvio | null>(null);

  const syncFallido = colaItem?.status === "failed";
  const enCola = !!colaItem && !syncFallido;
  const estadoVisible =
    localTerminal ?? (enCola && colaItem ? colaItem.estado : parada.estado);
  const terminado = isParadaCerrada(estadoVisible);
  const postergada = !terminado && isParadaPostergada(parada);
  const puedeActuar =
    rutaIniciada &&
    !terminado &&
    !colaItem &&
    (estadoVisible === "EN_CAMINO" || estadoVisible === "ASIGNADO");

  useEffect(() => {
    if (autoOpenEntrega && puedeActuar) {
      queueMicrotask(() => setModo("entregar"));
    }
  }, [autoOpenEntrega, puedeActuar]);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const all = await listPendingDeliveries();
        if (!cancelled) {
          setColaItem(all.find((d) => d.envioId === parada.id) ?? null);
        }
      } catch {
        /* IndexedDB no disponible */
      }
    }
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener(OFFLINE_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange);
    };
  }, [parada.id]);

  const showExpanded = isActive || expanded;

  async function captureLocation(): Promise<Ubicacion> {
    if (cachedLoc) return cachedLoc;
    return getDeliveryPosition(parada);
  }

  function abrir(next: "entregar" | "fallar") {
    setModo(next);
    setFormError(null);
    setCachedLoc(null);
    void getDeliveryPosition(parada).then((loc) => {
      if (loc) setCachedLoc(loc);
    });
  }

  function cerrarForm() {
    setModo("none");
    setFormError(null);
  }

  const cobroPendiente =
    mostrarCobro &&
    parada.tipoOrigen === "PARTICULAR" &&
    parada.pagador === "DESTINATARIO" &&
    (parada.estadoCobro ?? "PENDIENTE") === "PENDIENTE"
      ? {
          precioServicio: parada.precioServicio ?? null,
          medioPagoPrevisto: parada.medioPagoPrevisto ?? null,
        }
      : null;

  function registrado(estado: "ENTREGADO" | "FALLIDO") {
    setModo("none");
    setFormError(null);
    setLocalTerminal(estado);
    toast.success(estado === "ENTREGADO" ? "Entrega registrada ✓" : "Incidencia registrada");
    dispatchLocalEstado({ envioId: parada.id, estado });
    router.refresh();
  }

  /** Sin red: se guarda en el celular y se intenta enviar enseguida. */
  async function guardarEnCelular(
    reg: Registro,
    foto: File | undefined,
    loc: Ubicacion,
    cobroKey: string,
  ) {
    const q =
      reg.tipo === "entrega"
        ? await queueEntregaOffline({
            envioId: parada.id,
            destinatario: parada.destinatario,
            dni: reg.values.receptor.dni,
            receptorTipo: reg.values.receptor.receptorTipo,
            receptorNombre: reg.values.receptor.receptorNombre,
            cobro: reg.values.cobro
              ? { ...reg.values.cobro, idempotencyKey: cobroKey }
              : undefined,
            entregarSinCobrarMotivo: reg.values.entregarSinCobrarMotivo,
            lat: loc?.lat,
            lng: loc?.lng,
            fotoBlob: foto,
            fotoMime: foto?.type,
          })
        : await queueFalloOffline({
            envioId: parada.id,
            destinatario: parada.destinatario,
            nota: reg.values.nota,
            lat: loc?.lat,
            lng: loc?.lng,
            fotoBlob: foto,
            fotoMime: foto?.type,
          });

    if ("error" in q && q.error) {
      setFormError(q.error);
      return;
    }
    setModo("none");
    setFormError(null);

    // Intentá enviar ya: si volvió la señal no queda colgado.
    const flush = await flushOfflineQueue();
    const rechazo = flush.rejected.find((r) => r.envioId === parada.id);
    if (rechazo) {
      toast.error(`No se pudo registrar: ${rechazo.message}`);
      return;
    }
    if (flush.syncedEnvioIds.includes(parada.id)) {
      toast.success(reg.tipo === "entrega" ? "Entrega registrada ✓" : "Incidencia registrada");
      router.refresh();
      return;
    }
    toast.message("Sin señal: quedó guardado en el celular", {
      description:
        "Se envía solo cuando vuelva la señal. También podés tocar Reintentar en el aviso de arriba.",
    });
  }

  function registrar(reg: Registro) {
    setFormError(null);
    startTransition(async () => {
      const estado = reg.tipo === "entrega" ? "ENTREGADO" : "FALLIDO";
      const loc = await captureLocation();
      const foto = reg.values.foto ? await comprimirFoto(reg.values.foto) : undefined;
      // Misma key online y en la cola: el servidor no duplica el cobro.
      const cobroKey = `${parada.id}-cobro-${Date.now()}`;

      if (await shouldUseOfflineQueue()) {
        await guardarEnCelular(reg, foto, loc, cobroKey);
        return;
      }

      const toastId = `registrar-${parada.id}`;
      try {
        let fotoUrl: string | undefined;
        if (foto) {
          toast.loading("Subiendo foto...", { id: toastId });
          const fd = new FormData();
          fd.append("file", foto);
          const upload = await uploadFotoEntrega(fd);
          if ("error" in upload && upload.error) {
            setFormError(`${upload.error}. Podés quitar la foto y registrar igual.`);
            return;
          }
          fotoUrl = "url" in upload ? upload.url : undefined;
        }

        toast.loading(
          estado === "ENTREGADO" ? "Registrando entrega..." : "Registrando incidencia...",
          { id: toastId },
        );
        const result =
          reg.tipo === "entrega"
            ? await marcarEvento({
                envioId: parada.id,
                estado: "ENTREGADO",
                foto: fotoUrl,
                dni: reg.values.receptor.dni,
                receptorTipo: reg.values.receptor.receptorTipo,
                receptorNombre: reg.values.receptor.receptorNombre ?? undefined,
                lat: loc?.lat,
                lng: loc?.lng,
                ...(reg.values.entregarSinCobrarMotivo
                  ? { entregarSinCobrarMotivo: reg.values.entregarSinCobrarMotivo }
                  : reg.values.cobro
                    ? { cobro: { ...reg.values.cobro, idempotencyKey: cobroKey } }
                    : {}),
              })
            : await marcarEvento({
                envioId: parada.id,
                estado: "FALLIDO",
                nota: reg.values.nota,
                foto: fotoUrl,
                lat: loc?.lat,
                lng: loc?.lng,
              });

        // Error de negocio: se muestra en el formulario (queda abierto) y NO se encola.
        if ("error" in result && result.error) {
          setFormError(result.error);
          return;
        }
        registrado(estado);
      } catch (err) {
        if (isLikelyNetworkError(err)) {
          await guardarEnCelular(reg, foto, loc, cobroKey);
          return;
        }
        setFormError(errorAmigable(err));
      } finally {
        toast.dismiss(toastId);
      }
    });
  }

  function postergar() {
    startTransition(async () => {
      if (!isBrowserOnline()) {
        toast.error(SIN_SENAL_POSTERGAR);
        return;
      }
      try {
        const r = await postergarParada(parada.id);
        if ("error" in r && r.error) {
          toast.error(r.error);
          return;
        }
        cerrarForm();
        toast.success("Listo: la parada pasó al final. La retomás más tarde.");
        if ("postergadoAt" in r && r.postergadoAt) {
          dispatchPostergadaLocal({ envioId: parada.id, postergadoAt: r.postergadoAt });
        }
        router.refresh();
      } catch (err) {
        toast.error(
          isLikelyNetworkError(err)
            ? SIN_SENAL_POSTERGAR
            : "No se pudo dejar para más tarde. Probá de nuevo.",
        );
      }
    });
  }

  const numero = parada.numero ?? "–";

  if (!showExpanded) {
    const desde = asDate(parada.ventanaDesde);
    const hasta = asDate(parada.ventanaHasta);
    const urgencia = ventanaUrgencia(hasta);

    return (
      <button
        id={`parada-${parada.id}`}
        type="button"
        onClick={() => setExpanded(true)}
        className={cn(
          "surface-card interactive flex min-h-[52px] w-full scroll-mt-24 items-center gap-3 p-3 text-left active:bg-muted/40",
          terminado && "opacity-75",
        )}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold tabular-nums">
          {numero}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-medium">{parada.destinatario}</p>
          <p className="truncate text-xs text-muted-foreground">
            {direccionConLocalidad(parada.direccion, parada.localidad)}
          </p>
          <TiendaPedido parada={parada} />
          {postergada ? (
            <p className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
              <Clock className="size-3" />
              Para más tarde
            </p>
          ) : null}
          {!terminado && (urgencia === "pronto" || urgencia === "vencida") ? (
            <VentanaBanner desde={desde} hasta={hasta} terminado={false} compact />
          ) : null}
        </div>
        <EstadoBadge estado={estadoVisible} />
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  return (
    <article
      id={`parada-${parada.id}`}
      className={cn(
        "surface-card scroll-mt-24 overflow-hidden p-4 shadow-sm transition-shadow",
        isActive && "ring-2 ring-primary/30 shadow-md",
        terminado && "opacity-75",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums",
                isActive ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
              )}
            >
              {numero}
            </span>
            <span className={cn("font-semibold", isActive && "text-lg")}>
              {parada.destinatario}
            </span>
            {isActive && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Actual
              </span>
            )}
            {postergada && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-300">
                <Clock className="size-3" />
                Para más tarde
              </span>
            )}
            {enCola && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-500/20 dark:text-amber-100">
                Pendiente de sincronizar
              </span>
            )}
          </div>
          <TiendaPedido parada={parada} className="mt-1.5" />
        </div>
        <div className="flex items-center gap-1">
          <EstadoBadge estado={estadoVisible} />
          {!isActive && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="touch-target"
              onClick={() => setExpanded(false)}
              aria-label="Colapsar"
            >
              <ChevronUp className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <p className="mb-3 flex items-start gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        {direccionConLocalidad(parada.direccion, parada.localidad)}
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <a
          href={choferNavUrl(parada, "google")}
          target="_blank"
          rel="noopener noreferrer"
          className={ACCION_LINK}
        >
          <Navigation className="size-4" />
          Maps
        </a>
        <a
          href={choferNavUrl(parada, "waze")}
          target="_blank"
          rel="noopener noreferrer"
          className={ACCION_LINK}
        >
          <Navigation className="size-4" />
          Waze
        </a>
        {parada.telefono ? (
          <>
            <a href={choferPhoneHref(parada.telefono, "tel")} className={ACCION_LINK}>
              <Phone className="size-4" />
              Llamar
            </a>
            <a
              href={choferPhoneHref(parada.telefono, "whatsapp")}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                ACCION_LINK,
                "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200",
              )}
            >
              <MessageCircle className="size-4" />
              WhatsApp
            </a>
          </>
        ) : null}
      </div>

      <div className="mb-3">
        <VentanaBanner
          desde={asDate(parada.ventanaDesde)}
          hasta={asDate(parada.ventanaHasta)}
          terminado={terminado}
        />
      </div>

      {parada.notasEntrega && (
        <p className="mb-3 rounded-md bg-muted/50 p-2 text-sm">{parada.notasEntrega}</p>
      )}

      {enCola && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-center text-sm text-amber-950 dark:bg-amber-950/70 dark:text-amber-100">
          Guardado en el celular — se envía solo cuando haya señal
        </p>
      )}
      {syncFallido && colaItem && (
        <div className="mb-3 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>
            No se pudo registrar en el sistema: {colaItem.lastError ?? "error desconocido"}.
            Descartala desde el aviso de arriba y volvé a marcarla.
          </p>
        </div>
      )}

      {!terminado && !rutaIniciada && estadoVisible === "ASIGNADO" && (
        <p className="rounded-md bg-muted/50 p-3 text-center text-sm text-muted-foreground">
          Esperando inicio de ruta
        </p>
      )}

      {puedeActuar && modo === "none" && (
        <div className="grid grid-cols-1 gap-2">
          <Button
            size="lg"
            className={cn("text-base", isActive ? "min-h-16" : "min-h-14")}
            onClick={() => abrir("entregar")}
            disabled={pending}
          >
            <IdCard className="mr-2 size-5" />
            {isActive ? "Entregar con documento" : "Marcar entregado"}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="min-h-12"
            onClick={() => abrir("fallar")}
            disabled={pending}
          >
            No se pudo entregar
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="min-h-12 text-muted-foreground"
            onClick={postergar}
            disabled={pending}
          >
            <Clock className="mr-2 size-4" />
            {pending ? "..." : "Reintentar más tarde"}
          </Button>
        </div>
      )}

      {puedeActuar && modo === "entregar" && (
        <ParadaEntregarForm
          destinatario={parada.destinatario}
          cobroPendiente={cobroPendiente}
          pending={pending}
          error={formError}
          onSubmit={(values) => registrar({ tipo: "entrega", values })}
          onCancel={cerrarForm}
          onEdit={() => setFormError(null)}
        />
      )}

      {puedeActuar && modo === "fallar" && (
        <ParadaFallarForm
          pending={pending}
          error={formError}
          puedePostergar
          onSubmit={(values) => registrar({ tipo: "fallo", values })}
          onPostergar={postergar}
          onCancel={cerrarForm}
          onEdit={() => setFormError(null)}
        />
      )}
    </article>
  );
}
