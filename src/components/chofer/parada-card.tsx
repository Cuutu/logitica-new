"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EstadoBadge } from "@/components/envios/estado-badge";
import {
  marcarEvento,
  uploadFotoEntrega,
} from "@/app/chofer/actions";
import {
  flushOfflineQueue,
  isDeliveryQueued,
  queueEntregaOffline,
  queueFalloOffline,
  shouldUseOfflineQueue,
} from "@/lib/chofer-offline/sync";
import { listPendingDeliveries } from "@/lib/chofer-offline/db";
import {
  choferPhoneHref,
  isLikelyNetworkError,
} from "@/lib/chofer-offline/utils";
import { getDeliveryPosition } from "@/lib/chofer-offline/geolocation";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import { MOTIVOS_FALLIDO } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { MapPin, Navigation, ChevronDown, ChevronUp, Camera, MessageCircle, Clock, IdCard } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseDni } from "@/lib/envio/dni";
import { Input } from "@/components/ui/input";
import {
  formatVentanaChofer,
  ventanaUrgencia,
  type VentanaUrgencia,
} from "@/lib/timezone-ar";

type Parada = {
  id: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
  notasEntrega: string | null;
  ventanaDesde?: Date | string | null;
  ventanaHasta?: Date | string | null;
  tipoOrigen?: "CLIENTE" | "PARTICULAR";
  pagador?: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio?: number | null;
  medioPagoPrevisto?: string | null;
  estadoCobro?: string | null;
};

function asDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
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
      ? `Pasó la hora (${label}) — entregá ahora o dejalo para mañana`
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

function navUrl(direccion: string, provider: "google" | "waze") {
  const q = encodeURIComponent(direccion);
  if (provider === "waze") return `https://waze.com/ul?q=${q}&navigate=yes`;
  return `https://www.google.com/maps/dir/?api=1&destination=${q}`;
}

export function ParadaCard({
  parada,
  rutaIniciada,
  isActive,
  collapsed,
  autoOpenEntrega,
}: {
  parada: Parada;
  rutaIniciada: boolean;
  isActive: boolean;
  collapsed: boolean;
  autoOpenEntrega?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modo, setModo] = useState<"none" | "entregar" | "fallar">("none");
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const [dni, setDni] = useState("");
  const [cobroImporte, setCobroImporte] = useState("");
  const [cobroMedio, setCobroMedio] = useState("EFECTIVO");
  const [tenedorFondos, setTenedorFondos] = useState<"CHOFER" | "LOGISTICA">(
    "CHOFER",
  );
  const [sinCobrarMotivo, setSinCobrarMotivo] = useState("");
  const [entregarSinCobrar, setEntregarSinCobrar] = useState(false);
  const [fotoNombre, setFotoNombre] = useState<string | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [cachedLoc, setCachedLoc] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [expanded, setExpanded] = useState(!collapsed);
  const [queuedSync, setQueuedSync] = useState(false);
  const [localTerminal, setLocalTerminal] = useState<EstadoEnvio | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fotoPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (fotoPreviewRef.current) URL.revokeObjectURL(fotoPreviewRef.current);
    };
  }, []);

  const estadoVisible = localTerminal ?? parada.estado;
  const terminado = estadoVisible === "ENTREGADO" || estadoVisible === "FALLIDO";
  const puedeActuar =
    rutaIniciada &&
    !terminado &&
    !queuedSync &&
    (estadoVisible === "EN_CAMINO" || estadoVisible === "ASIGNADO");

  useEffect(() => {
    if (autoOpenEntrega && puedeActuar) {
      queueMicrotask(() => setModo("entregar"));
    }
  }, [autoOpenEntrega, puedeActuar]);

  useEffect(() => {
    async function refresh() {
      const queued = await isDeliveryQueued(parada.id);
      setQueuedSync(queued);
      if (queued) {
        const all = await listPendingDeliveries();
        const item = all.find((d) => d.envioId === parada.id);
        if (item) setLocalTerminal(item.estado);
      }
    }
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener(OFFLINE_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(OFFLINE_CHANGED_EVENT, onChange);
  }, [parada.id]);

  const showExpanded = isActive || expanded;

  async function captureLocation() {
    if (cachedLoc) return cachedLoc;
    return getDeliveryPosition();
  }

  async function afterQueuedLocally(kind: "entrega" | "fallo") {
    setModo("none");
    setQueuedSync(true);
    setLocalTerminal(kind === "entrega" ? "ENTREGADO" : "FALLIDO");

    // Intentá sync ya — si hay señal y Blob OK, no queda colgado el banner.
    const flush = await flushOfflineQueue();
    if (flush.deliveriesSynced > 0) {
      setQueuedSync(false);
      toast.success(kind === "entrega" ? "Entrega registrada ✓" : "Incidencia registrada");
      router.refresh();
      return;
    }
    if (flush.errors.length) {
      toast.error(flush.errors[0]);
      toast.message("Quedó guardado en el celular — tocá Sync cuando se pueda");
      return;
    }
    toast.success("Guardado en el celular — se sincroniza al tener señal");
  }

  function clearFoto() {
    if (fotoPreviewRef.current) {
      URL.revokeObjectURL(fotoPreviewRef.current);
      fotoPreviewRef.current = null;
    }
    setFotoPreview(null);
    setFotoNombre(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const requiereCobro =
    parada.tipoOrigen === "PARTICULAR" &&
    parada.pagador === "DESTINATARIO" &&
    (parada.estadoCobro ?? "PENDIENTE") === "PENDIENTE";

  function openEntregar() {
    setModo("entregar");
    setDni("");
    setCobroImporte(
      parada.precioServicio != null ? String(parada.precioServicio) : "",
    );
    const medio = parada.medioPagoPrevisto || "EFECTIVO";
    setCobroMedio(medio);
    setTenedorFondos(medio === "EFECTIVO" ? "CHOFER" : "LOGISTICA");
    setSinCobrarMotivo("");
    setEntregarSinCobrar(false);
    clearFoto();
    setCachedLoc(null);
    void getDeliveryPosition().then((loc) => {
      if (loc) setCachedLoc(loc);
    });
  }

  function openFallar() {
    setModo("fallar");
    setMotivo("");
    setNota("");
    clearFoto();
    setCachedLoc(null);
    void getDeliveryPosition().then((loc) => {
      if (loc) setCachedLoc(loc);
    });
  }

  async function handleEntregar() {
    startTransition(async () => {
      const parsed = parseDni(dni);
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }

      const loc = await captureLocation();
      const fotoFile = fileRef.current?.files?.[0];
      const fotoBlob = fotoFile || undefined;

      const offline = await shouldUseOfflineQueue();

      if (offline) {
        const q = await queueEntregaOffline({
          envioId: parada.id,
          destinatario: parada.destinatario,
          dni: parsed.dni,
          nota: undefined,
          lat: loc?.lat,
          lng: loc?.lng,
          fotoBlob,
          fotoMime: fotoBlob?.type,
        });
        if ("error" in q && q.error) {
          toast.error(q.error);
          return;
        }
        await afterQueuedLocally("entrega");
        return;
      }

      let fotoUrl: string | undefined;

      try {
        if (fotoBlob) {
          toast.loading("Subiendo foto...", { id: "upload" });
          const fd = new FormData();
          fd.append("file", fotoBlob);
          const upload = await uploadFotoEntrega(fd);
          toast.dismiss("upload");
          if ("error" in upload && upload.error) throw new Error(upload.error);
          if (!("url" in upload) || !upload.url) throw new Error("Error al subir foto");
          fotoUrl = upload.url;
        }

        toast.loading("Registrando entrega...", { id: "save" });
        const result = await marcarEvento({
          envioId: parada.id,
          estado: "ENTREGADO",
          dni: parsed.dni,
          foto: fotoUrl,
          nota: undefined,
          lat: loc?.lat,
          lng: loc?.lng,
          ...(requiereCobro
            ? entregarSinCobrar
              ? { entregarSinCobrarMotivo: sinCobrarMotivo.trim() }
              : {
                  cobro: {
                    importe: cobroImporte,
                    medioPago: cobroMedio,
                    tenedorFondos,
                    idempotencyKey: `${parada.id}-cobro-${Date.now()}`,
                  },
                }
            : {}),
        });
        toast.dismiss("save");

        if ("error" in result && result.error) throw new Error(result.error);

        setModo("none");
        setLocalTerminal("ENTREGADO");
        toast.success("Entrega registrada ✓");
        router.refresh();
      } catch (err) {
        toast.dismiss("upload");
        toast.dismiss("save");
        const q = await queueEntregaOffline({
          envioId: parada.id,
          destinatario: parada.destinatario,
          dni: parsed.dni,
          nota: undefined,
          lat: loc?.lat,
          lng: loc?.lng,
          fotoBlob,
          fotoMime: fotoBlob?.type,
        });
        if ("error" in q && q.error) {
          toast.error(isLikelyNetworkError(err) ? "Sin conexión — no se pudo guardar" : (err instanceof Error ? err.message : "Error"));
          return;
        }
        if (!isLikelyNetworkError(err) && err instanceof Error) {
          toast.error(err.message);
        }
        await afterQueuedLocally("entrega");
      }
    });
  }

  async function handleFallar() {
    if (!motivo) {
      toast.error("Seleccioná un motivo");
      return;
    }
    if (motivo === "Otro" && !nota.trim()) {
      toast.error("Describí el motivo");
      return;
    }

    startTransition(async () => {
      const loc = await captureLocation();
      const extra = nota.trim();
      const notaFinal =
        motivo === "Otro"
          ? extra || "Otro"
          : extra
            ? `${motivo}. ${extra}`
            : motivo;
      const fotoFile = fileRef.current?.files?.[0];
      const fotoBlob = fotoFile || undefined;
      const offline = await shouldUseOfflineQueue();

      if (offline) {
        const q = await queueFalloOffline({
          envioId: parada.id,
          destinatario: parada.destinatario,
          nota: notaFinal,
          lat: loc?.lat,
          lng: loc?.lng,
          fotoBlob,
          fotoMime: fotoBlob?.type,
        });
        if ("error" in q && q.error) {
          toast.error(q.error);
          return;
        }
        await afterQueuedLocally("fallo");
        return;
      }

      toast.loading("Registrando incidencia...", { id: "fail" });
      try {
        let fotoUrl: string | undefined;
        if (fotoBlob) {
          toast.loading("Subiendo foto...", { id: "fail-upload" });
          const fd = new FormData();
          fd.append("file", fotoBlob);
          const upload = await uploadFotoEntrega(fd);
          toast.dismiss("fail-upload");
          if ("error" in upload && upload.error) throw new Error(upload.error);
          if (!("url" in upload) || !upload.url) {
            throw new Error("Error al subir foto");
          }
          fotoUrl = upload.url;
        }

        const result = await marcarEvento({
          envioId: parada.id,
          estado: "FALLIDO",
          nota: notaFinal,
          foto: fotoUrl,
          lat: loc?.lat,
          lng: loc?.lng,
        });
        toast.dismiss("fail");

        if ("error" in result && result.error) throw new Error(result.error);

        toast.success("Incidencia registrada");
        setModo("none");
        clearFoto();
        setLocalTerminal("FALLIDO");
        router.refresh();
      } catch (err) {
        toast.dismiss("fail");
        toast.dismiss("fail-upload");
        const q = await queueFalloOffline({
          envioId: parada.id,
          destinatario: parada.destinatario,
          nota: notaFinal,
          lat: loc?.lat,
          lng: loc?.lng,
          fotoBlob,
          fotoMime: fotoBlob?.type,
        });
        if ("error" in q && q.error) {
          toast.error(q.error);
          return;
        }
        if (!isLikelyNetworkError(err) && err instanceof Error) {
          toast.error(err.message);
        }
        await afterQueuedLocally("fallo");
      }
    });
  }

  if (!showExpanded && !terminado) {
    const desde = asDate(parada.ventanaDesde);
    const hasta = asDate(parada.ventanaHasta);
    const urgencia = ventanaUrgencia(hasta);

    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="surface-card interactive flex min-h-[52px] w-full items-center gap-3 p-3 text-left active:bg-muted/40"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-bold">
          {parada.orden}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-medium">{parada.destinatario}</p>
          <p className="truncate text-xs text-muted-foreground">{parada.direccion}</p>
          {urgencia === "pronto" || urgencia === "vencida" ? (
            <VentanaBanner
              desde={desde}
              hasta={hasta}
              terminado={false}
              compact
            />
          ) : null}
        </div>
        <EstadoBadge estado={estadoVisible} />
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>
    );
  }

  return (
    <article
      className={cn(
        "surface-card overflow-hidden p-4 shadow-sm transition-shadow",
        isActive && "ring-2 ring-primary/30 shadow-md",
        terminado && "opacity-75",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-full text-sm font-bold text-primary-foreground",
                isActive ? "bg-primary" : "bg-muted text-foreground",
              )}
            >
              {parada.orden}
            </span>
            <span className={cn("font-semibold", isActive && "text-lg")}>
              {parada.destinatario}
            </span>
            {isActive && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Actual
              </span>
            )}
            {queuedSync && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-500/20 dark:text-amber-100">
                Pendiente sync
              </span>
            )}
          </div>
          {parada.telefono && (
            <div className="mt-2 flex flex-wrap gap-2">
              <a
                href={choferPhoneHref(parada.telefono, "tel")}
                className="interactive inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold"
              >
                {parada.telefono}
              </a>
              <a
                href={choferPhoneHref(parada.telefono, "whatsapp")}
                target="_blank"
                rel="noopener noreferrer"
                className="interactive inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200"
              >
                <MessageCircle className="size-4" />
                WhatsApp
              </a>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <EstadoBadge estado={estadoVisible} />
          {!isActive && !terminado && (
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
        {parada.direccion}
      </p>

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

      {!terminado && queuedSync && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-center text-sm text-amber-950 dark:bg-amber-950/70 dark:text-amber-100">
          Guardado en el celular — aún no llegó al servidor (falló el sync)
        </p>
      )}
      {terminado && queuedSync && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-center text-sm text-amber-950 dark:bg-amber-950/70 dark:text-amber-100">
          Entrega local OK — falta sincronizar con el servidor
        </p>
      )}

      {!terminado && !rutaIniciada && estadoVisible === "ASIGNADO" && (
        <p className="rounded-md bg-muted/50 p-3 text-center text-sm text-muted-foreground">
          Esperando inicio de ruta
        </p>
      )}

      {puedeActuar && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <a
              href={navUrl(parada.direccion, "google")}
              target="_blank"
              rel="noopener noreferrer"
              className="interactive inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border bg-background text-sm font-semibold active:bg-muted"
            >
              <Navigation className="size-4" />
              Maps
            </a>
            <a
              href={navUrl(parada.direccion, "waze")}
              target="_blank"
              rel="noopener noreferrer"
              className="interactive inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border bg-background text-sm font-semibold active:bg-muted"
            >
              <Navigation className="size-4" />
              Waze
            </a>
          </div>

          {modo === "none" && (
            <div className="grid grid-cols-1 gap-2">
              {isActive ? (
                <>
                  <Button
                    size="lg"
                    className="min-h-16 text-base"
                    onClick={openEntregar}
                  >
                    <IdCard className="mr-2 size-5" />
                    Entregar con documento
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="min-h-12"
                    onClick={openFallar}
                  >
                    No entregó
                  </Button>
                </>
              ) : (
                <>
                  <Button size="lg" className="min-h-14 text-base" onClick={openEntregar}>
                    Marcar entregado
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="min-h-12"
                    onClick={openFallar}
                  >
                    No se pudo entregar
                  </Button>
                </>
              )}
            </div>
          )}

          {(modo === "entregar" || modo === "fallar") && (
            <input
              ref={fileRef}
              id={`foto-${parada.id}`}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={() => {
                const f = fileRef.current?.files?.[0];
                if (!f) {
                  clearFoto();
                  return;
                }
                if (fotoPreviewRef.current) URL.revokeObjectURL(fotoPreviewRef.current);
                const url = URL.createObjectURL(f);
                fotoPreviewRef.current = url;
                setFotoPreview(url);
                setFotoNombre(f.name);
              }}
            />
          )}

          {modo === "entregar" && (
            <div className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4">
              <div className="space-y-1">
                <p className="text-base font-semibold">Confirmar entrega</p>
                <p className="text-sm text-muted-foreground">
                  Pedile el DNI a <span className="font-medium text-foreground">{parada.destinatario}</span> y cargalo abajo.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`dni-${parada.id}`} className="text-sm font-semibold">
                  DNI de quien recibe <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`dni-${parada.id}`}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ej: 30123456"
                  value={dni}
                  onChange={(e) => setDni(e.target.value)}
                  className="min-h-12 text-base"
                  autoFocus
                />
                <p className="text-xs text-muted-foreground">Solo números, 7 u 8 dígitos.</p>
              </div>

              {requiereCobro ? (
                <div className="space-y-3 rounded-xl border border-[#05ba75]/40 bg-[#05ba75]/10 p-3">
                  <p className="text-base font-bold text-[#05ba75]">
                    Cobrar $
                    {parada.precioServicio != null
                      ? Math.round(parada.precioServicio).toLocaleString("es-AR")
                      : "—"}{" "}
                    al entregar
                  </p>
                  {parada.medioPagoPrevisto ? (
                    <p className="text-xs text-muted-foreground">
                      Medio previsto: {parada.medioPagoPrevisto.replace("_", " ")}
                    </p>
                  ) : null}
                  {!entregarSinCobrar ? (
                    <>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold">
                          Importe cobrado *
                        </Label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          className="min-h-12"
                          value={cobroImporte}
                          onChange={(e) => setCobroImporte(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold">Medio real *</Label>
                        <Select
                          value={cobroMedio}
                          onValueChange={(v) => {
                            const next = v ?? "EFECTIVO";
                            setCobroMedio(next);
                            setTenedorFondos(
                              next === "EFECTIVO" ? "CHOFER" : "LOGISTICA",
                            );
                          }}
                          items={[
                            { value: "EFECTIVO", label: "Efectivo" },
                            { value: "TRANSFERENCIA", label: "Transferencia" },
                            { value: "MERCADO_PAGO", label: "Mercado Pago" },
                            { value: "TARJETA", label: "Tarjeta" },
                            { value: "OTRO", label: "Otro" },
                          ]}
                        >
                          <SelectTrigger className="min-h-12 w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="EFECTIVO">Efectivo</SelectItem>
                            <SelectItem value="TRANSFERENCIA">
                              Transferencia
                            </SelectItem>
                            <SelectItem value="MERCADO_PAGO">
                              Mercado Pago
                            </SelectItem>
                            <SelectItem value="TARJETA">Tarjeta</SelectItem>
                            <SelectItem value="OTRO">Otro</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold">
                          ¿Quién quedó con el dinero? *
                        </Label>
                        <Select
                          value={tenedorFondos}
                          onValueChange={(v) =>
                            setTenedorFondos(
                              v === "LOGISTICA" ? "LOGISTICA" : "CHOFER",
                            )
                          }
                          items={[
                            {
                              value: "CHOFER",
                              label: "Yo (chofer) — se descuenta al liquidar",
                            },
                            {
                              value: "LOGISTICA",
                              label: "La logística (cuenta / caja)",
                            },
                          ]}
                        >
                          <SelectTrigger className="min-h-12 w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CHOFER">
                              Yo (chofer) — se descuenta al liquidar
                            </SelectItem>
                            <SelectItem value="LOGISTICA">
                              La logística (cuenta / caja)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Efectivo o transferencia a tu cuenta → chofer.
                          Transferencia a la logística → logística.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 w-full text-amber-600"
                        onClick={() => setEntregarSinCobrar(true)}
                      >
                        Entregar sin cobrar…
                      </Button>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold">
                        Motivo (obligatorio) *
                      </Label>
                      <Textarea
                        value={sinCobrarMotivo}
                        onChange={(e) => setSinCobrarMotivo(e.target.value)}
                        className="min-h-20"
                        placeholder="Por qué no se cobró"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11"
                        onClick={() => setEntregarSinCobrar(false)}
                      >
                        Volver a cobrar
                      </Button>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Foto del paquete</Label>
                {fotoPreview ? (
                  <div className="overflow-hidden rounded-xl border bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fotoPreview}
                      alt="Foto del paquete"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <Camera className="size-3.5 shrink-0" />
                        {fotoNombre}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        onClick={clearFoto}
                      >
                        Quitar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="interactive flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-background px-4 py-5 text-center active:bg-muted/50"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Camera className="size-5" />
                    </span>
                    <span className="text-sm font-semibold">Sacar o elegir foto</span>
                    <span className="text-xs text-muted-foreground">Opcional — prueba de entrega</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <Button
                  onClick={handleEntregar}
                  disabled={pending || !dni.trim()}
                  className="min-h-14 w-full text-base font-semibold"
                  size="lg"
                >
                  {pending ? "Guardando..." : "Listo, quedó entregado"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setModo("none")}
                  disabled={pending}
                  className="min-h-11 w-full"
                >
                  Volver
                </Button>
              </div>
            </div>
          )}

          {modo === "fallar" && (
            <div className="space-y-3">
              <div>
                <Label>Motivo *</Label>
                <Select
                  value={motivo}
                  onValueChange={(v) => setMotivo(v ?? "")}
                  items={MOTIVOS_FALLIDO.map((m) => ({ value: m, label: m }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccionar motivo" />
                  </SelectTrigger>
                  <SelectContent>
                    {MOTIVOS_FALLIDO.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`nota-fallo-${parada.id}`}>
                  Notas{motivo === "Otro" ? " *" : " (opcional)"}
                </Label>
                <Textarea
                  id={`nota-fallo-${parada.id}`}
                  placeholder={
                    motivo === "Otro"
                      ? "Describí el motivo"
                      : "Detalle extra para la tienda u operación"
                  }
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Foto (opcional)</Label>
                {fotoPreview ? (
                  <div className="overflow-hidden rounded-xl border bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fotoPreview}
                      alt="Foto de la incidencia"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <Camera className="size-3.5 shrink-0" />
                        {fotoNombre}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        onClick={clearFoto}
                      >
                        Quitar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="interactive flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-background px-4 py-5 text-center active:bg-muted/50"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                      <Camera className="size-5" />
                    </span>
                    <span className="text-sm font-semibold">Sacar o elegir foto</span>
                    <span className="text-xs text-muted-foreground">
                      Evidencia del intento fallido
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" onClick={() => setModo("none")} disabled={pending}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleFallar}
                  disabled={pending || !motivo || (motivo === "Otro" && !nota.trim())}
                  className="min-h-12"
                >
                  {pending ? "..." : "Confirmar"}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </article>
  );
}
