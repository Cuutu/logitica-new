"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ParadaCard, type ParadaCardData } from "@/components/chofer/parada-card";
import { SalirARutaButton } from "@/components/chofer/salir-a-ruta-button";
import { ChoferLocationTracker } from "@/components/chofer/chofer-location-tracker";
import { ChoferQrScanner } from "@/components/chofer/chofer-qr-scanner";
import type {
  ChoferAvisoManana,
  ChoferDiaView,
  ChoferJornadaTerminada,
  ParadaDia,
} from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  applyLocalOverrides,
  cacheChoferDia,
  loadCachedChoferDia,
  CHOFER_ESTADO_LOCAL_CLEAR_EVENT,
  CHOFER_ESTADO_LOCAL_EVENT,
  CHOFER_POSTERGADA_LOCAL_EVENT,
  CHOFER_RUTA_INICIADA_EVENT,
  type LocalEstadoOverride,
  type LocalPostergada,
} from "@/lib/chofer-offline/route-cache";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import { listPendingDeliveries } from "@/lib/chofer-offline/db";
import { isBrowserOnline } from "@/lib/chofer-offline/utils";
import {
  isParadaCerrada,
  ordenarParadas,
  textoAvisoManana,
} from "@/lib/envio/paradas-chofer";
import { formatMoney } from "@/lib/liquidaciones/format";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Package,
  PartyPopper,
  RefreshCw,
  Route as RouteIcon,
} from "lucide-react";

type Props = {
  initialDia: ChoferDiaView | null;
  choferNombre: string;
  ubicacionHabilitada: boolean;
  /** Tuvo rutas hoy y están todas finalizadas. */
  jornadaTerminada?: ChoferJornadaTerminada | null;
  /** Rutas ya armadas para mañana. */
  avisoManana?: ChoferAvisoManana | null;
};

function toCardData(envio: ParadaDia): ParadaCardData {
  return {
    id: envio.id,
    destinatario: envio.destinatario,
    direccion: envio.direccion,
    localidad: envio.localidad,
    lat: envio.lat,
    lng: envio.lng,
    telefono: envio.telefono,
    estado: envio.estado,
    numero: envio.ordenDisplay,
    notasEntrega: envio.notasEntrega,
    ventanaDesde: envio.ventanaDesde,
    ventanaHasta: envio.ventanaHasta,
    clienteNombre: envio.clienteNombre,
    numeroPedido: envio.numeroPedido,
    postergadoAt: envio.postergadoAt,
  };
}

function AvisoManana({ aviso }: { aviso: ChoferAvisoManana | null | undefined }) {
  const texto = aviso ? textoAvisoManana(aviso.paradas) : null;
  if (!texto) return null;
  return (
    <p className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card/70 px-3 py-2 text-xs text-muted-foreground">
      <CalendarDays className="size-3.5 shrink-0 text-primary" />
      <span>
        <span className="font-semibold text-foreground">{texto}</span>
        {aviso && aviso.rutas > 1 ? ` en ${aviso.rutas} rutas` : ""}
      </span>
    </p>
  );
}

function JornadaTerminada({
  resumen,
  avisoManana,
  refreshing,
  onRefresh,
}: {
  resumen: ChoferJornadaTerminada;
  avisoManana: ChoferAvisoManana | null | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { aRendir } = resumen;
  const soloEfectivo = aRendir.cantidad > 0 && aRendir.efectivo === aRendir.total;
  return (
    <section
      aria-live="polite"
      className="surface-card overflow-hidden border-primary/15 bg-card/85 p-6 text-center shadow-xl shadow-black/15"
    >
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
        <PartyPopper className="size-7" />
      </div>
      <h2 className="mt-5 text-xl font-bold">Jornada terminada</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
        {resumen.rutas === 1
          ? "Cerraste tu ruta de hoy. ¡Buen trabajo!"
          : `Cerraste tus ${resumen.rutas} rutas de hoy. ¡Buen trabajo!`}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-border/60 bg-muted/35 px-2 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Entregadas
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">
            {resumen.entregadas}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-muted/35 px-2 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Fallidas
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-400">
            {resumen.fallidas}
          </p>
        </div>
      </div>

      {aRendir.cantidad > 0 ? (
        <div className="mt-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-200">
            {soloEfectivo ? "Efectivo a rendir" : "Cobros a rendir"}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-100">
            {formatMoney(aRendir.total)}
          </p>
          <p className="mt-0.5 text-xs text-amber-100/80">
            {aRendir.cantidad === 1 ? "1 cobro" : `${aRendir.cantidad} cobros`} que quedaron
            en tus manos
            {!soloEfectivo && aRendir.efectivo > 0
              ? ` · ${formatMoney(aRendir.efectivo)} en efectivo`
              : ""}
          </p>
        </div>
      ) : null}

      <div className="mt-4">
        <AvisoManana aviso={avisoManana} />
      </div>

      <Button
        type="button"
        size="lg"
        variant="outline"
        className="mt-5 min-h-12 w-full text-base"
        disabled={refreshing}
        onClick={onRefresh}
      >
        <RefreshCw className={cn("mr-2 size-4", refreshing && "animate-spin")} />
        {refreshing ? "Actualizando..." : "Actualizar jornada"}
      </Button>
    </section>
  );
}

export function ChoferRutaView({
  initialDia,
  choferNombre,
  ubicacionHabilitada,
  jornadaTerminada,
  avisoManana,
}: Props) {
  const router = useRouter();
  const [dia, setDia] = useState<ChoferDiaView | null>(initialDia);
  const [fromCache, setFromCache] = useState(false);
  const [overrides, setOverrides] = useState<Map<string, EstadoEnvio>>(new Map());
  const [postergadas, setPostergadas] = useState<Map<string, Date>>(new Map());
  const [completadasAbiertas, setCompletadasAbiertas] = useState(false);
  const [scrollTick, setScrollTick] = useState(0);
  const scrollPendienteRef = useRef(false);
  const [refreshing, startRefresh] = useTransition();

  const view = useMemo(
    () => (dia ? applyLocalOverrides(dia, overrides, postergadas) : null),
    [dia, overrides, postergadas],
  );

  useEffect(() => {
    if (initialDia) {
      void cacheChoferDia(initialDia);
      queueMicrotask(() => {
        setDia(initialDia);
        setFromCache(false);
      });
    } else if (isBrowserOnline()) {
      // El servidor ya no tiene rutas abiertas (ej. se cerró la última parada):
      // mostrar "Jornada terminada" / "Sin rutas" en vez de la ruta vieja.
      queueMicrotask(() => {
        setDia(null);
        setFromCache(false);
      });
    }
  }, [initialDia]);

  useEffect(() => {
    // Offline sin datos del servidor: usar la ruta guardada (salvo jornada ya cerrada).
    if (!isBrowserOnline() && !dia && !jornadaTerminada) {
      void loadCachedChoferDia().then((cached) => {
        if (cached) {
          setDia(cached);
          setFromCache(true);
        }
      });
    }
  }, [dia, jornadaTerminada]);

  /** Cola offline → estados locales (progreso 1/5 aunque el server diga 0). */
  useEffect(() => {
    async function hydrateQueue() {
      const pending = await listPendingDeliveries();
      // Las rechazadas por el servidor no cuentan como hechas.
      const activas = pending.filter((p) => p.status !== "failed");
      setOverrides((prev) => {
        const next = new Map(prev);
        for (const [id, estado] of prev) {
          if (isParadaCerrada(estado) && !activas.some((p) => p.envioId === id)) {
            const server = dia?.envios.find((e) => e.id === id);
            if (server && server.estado === estado) next.delete(id);
          }
        }
        for (const p of activas) {
          next.set(p.envioId, p.estado);
        }
        return next;
      });
    }

    void hydrateQueue();
    const onQueue = () => {
      void hydrateQueue();
    };
    window.addEventListener(OFFLINE_CHANGED_EVENT, onQueue);
    return () => window.removeEventListener(OFFLINE_CHANGED_EVENT, onQueue);
  }, [dia]);

  useEffect(() => {
    const pedirScroll = () => {
      scrollPendienteRef.current = true;
      setScrollTick((t) => t + 1);
    };

    const onEstado = (e: Event) => {
      const detail = (e as CustomEvent<LocalEstadoOverride>).detail;
      if (!detail?.envioId) return;
      setOverrides((prev) => {
        const next = new Map(prev);
        next.set(detail.envioId, detail.estado);
        return next;
      });
      if (isParadaCerrada(detail.estado)) pedirScroll();
    };

    const onClear = (e: Event) => {
      const ids = (e as CustomEvent<{ envioIds: string[] }>).detail?.envioIds ?? [];
      if (ids.length === 0) return;
      setOverrides((prev) => {
        const next = new Map(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
    };

    const onPostergada = (e: Event) => {
      const detail = (e as CustomEvent<LocalPostergada>).detail;
      if (!detail?.envioId) return;
      const at = new Date(detail.postergadoAt);
      if (Number.isNaN(at.getTime())) return;
      setPostergadas((prev) => {
        const next = new Map(prev);
        next.set(detail.envioId, at);
        return next;
      });
      pedirScroll();
    };

    const onRutaIniciada = (e: Event) => {
      const ids = (e as CustomEvent<{ envioIds: string[] }>).detail?.envioIds ?? [];
      setOverrides((prev) => {
        const next = new Map(prev);
        for (const id of ids) next.set(id, "EN_CAMINO");
        return next;
      });
      setDia((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          rutaIniciada: true,
          puedeIniciar: prev.envios.some(
            (env) =>
              env.estado === "ASIGNADO" &&
              !ids.includes(env.id),
          ),
        };
      });
    };

    window.addEventListener(CHOFER_ESTADO_LOCAL_EVENT, onEstado);
    window.addEventListener(CHOFER_ESTADO_LOCAL_CLEAR_EVENT, onClear);
    window.addEventListener(CHOFER_POSTERGADA_LOCAL_EVENT, onPostergada);
    window.addEventListener(CHOFER_RUTA_INICIADA_EVENT, onRutaIniciada);
    return () => {
      window.removeEventListener(CHOFER_ESTADO_LOCAL_EVENT, onEstado);
      window.removeEventListener(CHOFER_ESTADO_LOCAL_CLEAR_EVENT, onClear);
      window.removeEventListener(CHOFER_POSTERGADA_LOCAL_EVENT, onPostergada);
      window.removeEventListener(CHOFER_RUTA_INICIADA_EVENT, onRutaIniciada);
    };
  }, []);

  const activaId = view?.paradaActiva?.id;

  /** Después de entregar / fallar / postergar: ir a la próxima parada pendiente. */
  useEffect(() => {
    if (!scrollPendienteRef.current) return;
    scrollPendienteRef.current = false;
    if (!activaId) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`parada-${activaId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scrollTick, activaId]);

  const trackerRutaId =
    view?.paradaActiva?.rutaId ?? view?.primaryRutaId ?? "";

  const asignadoIds =
    view?.envios.filter((e) => e.estado === "ASIGNADO").map((e) => e.id) ?? [];

  const pendientes = useMemo(
    () =>
      view
        ? ordenarParadas(
            view.envios.filter((e) => !isParadaCerrada(e.estado)),
            (e) => e.ordenDisplay,
          )
        : [],
    [view],
  );

  const cerradas = useMemo(
    () =>
      view
        ? view.envios
            .filter((e) => isParadaCerrada(e.estado))
            .sort((a, b) => a.ordenDisplay - b.ordenDisplay)
        : [],
    [view],
  );

  const routeGroups =
    view?.rutas
      .map((ruta, index) => ({
        id: ruta.id,
        index,
        envios: pendientes.filter((envio) => envio.rutaId === ruta.id),
      }))
      .filter((group) => group.envios.length > 0) ?? [];

  const firstName = choferNombre.trim().split(/\s+/)[0] || choferNombre;

  function refreshDay() {
    startRefresh(() => router.refresh());
  }

  function renderParada(envio: ParadaDia) {
    if (!view) return null;
    return (
      <ParadaCard
        key={envio.id}
        parada={toCardData(envio)}
        rutaIniciada={
          view.rutaIniciada &&
          (envio.estado === "EN_CAMINO" ||
            envio.estado === "ENTREGADO" ||
            envio.estado === "FALLIDO")
        }
        isActive={
          view.paradaActiva?.id === envio.id &&
          (envio.estado === "EN_CAMINO" || !view.rutaIniciada)
        }
        collapsed={view.paradaActiva?.id !== envio.id}
      />
    );
  }

  const estadoChip = view?.rutaIniciada
    ? "En recorrido"
    : view
      ? "Lista"
      : jornadaTerminada
        ? "Terminada"
        : "Sin rutas";

  return (
    <div className="relative overscroll-contain-y bg-background">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.13),transparent_68%)]" />

      {view?.rutaIniciada && trackerRutaId && ubicacionHabilitada && (
        <ChoferLocationTracker rutaId={trackerRutaId} activo />
      )}

      <div className="relative mx-auto max-w-lg px-4 pb-6 pt-5">
        <header className="mb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/15">
                <Package className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Jornada de hoy
                </p>
                <h1 className="truncate text-2xl font-bold leading-tight">
                  Hola, {firstName}
                </h1>
              </div>
            </div>

            <span
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
                view?.rutaIniciada
                  ? "border-primary/30 bg-primary/15 text-primary"
                  : view || jornadaTerminada
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                    : "border-border bg-card text-muted-foreground",
              )}
            >
              {view?.rutaIniciada ? (
                <RouteIcon className="size-3.5" />
              ) : view || jornadaTerminada ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Clock3 className="size-3.5" />
              )}
              {estadoChip}
            </span>
          </div>

          {fromCache && (
            <p className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-100">
              Ruta guardada en el celular — puede no estar al día
            </p>
          )}
        </header>

        {!view && jornadaTerminada ? (
          <JornadaTerminada
            resumen={jornadaTerminada}
            avisoManana={avisoManana}
            refreshing={refreshing}
            onRefresh={refreshDay}
          />
        ) : !view ? (
          <section
            aria-live="polite"
            className="surface-card overflow-hidden border-primary/15 bg-card/85 p-6 text-center shadow-xl shadow-black/15"
          >
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Clock3 className="size-7" />
            </div>
            <h2 className="mt-5 text-xl font-bold">Todavía no tenés rutas asignadas</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
              Cuando operación prepare tu jornada, las rutas y paradas van a aparecer acá automáticamente.
            </p>

            <div className="mt-4">
              <AvisoManana aviso={avisoManana} />
            </div>

            <Button
              type="button"
              size="lg"
              className="mt-6 min-h-12 w-full text-base"
              disabled={refreshing}
              onClick={refreshDay}
            >
              <RefreshCw className={cn("mr-2 size-4", refreshing && "animate-spin")} />
              {refreshing ? "Actualizando..." : "Actualizar jornada"}
            </Button>

            <p className="mt-4 text-xs text-muted-foreground">
              También te avisaremos cuando haya una nueva asignación.
            </p>
          </section>
        ) : (
          <div className="space-y-5">
            <section className="rounded-3xl border border-primary/20 bg-primary/[0.08] p-5 shadow-lg shadow-primary/5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">
                    Progreso de la jornada
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {view.completadas} de {view.envios.length} paradas
                  </p>
                </div>
                <span className="text-3xl font-bold tabular-nums text-primary">
                  {view.progress}%
                </span>
              </div>

              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-black/25">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
                  style={{ width: `${view.progress}%` }}
                />
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                {view.rutaCount === 1
                  ? "1 ruta en tu jornada"
                  : `${view.rutaCount} rutas en tu jornada`}
              </p>

              {view.puedeIniciar && (
                <div className="mt-5 border-t border-primary/15 pt-5">
                  <p className="mb-3 text-sm text-muted-foreground">
                    {view.envios.filter((e) => e.estado === "ASIGNADO").length} paradas
                    {view.rutaIniciada ? " nuevas listas para continuar" : " listas para comenzar"}
                  </p>
                  <SalirARutaButton asignadoIds={asignadoIds} />
                </div>
              )}
            </section>

            <AvisoManana aviso={avisoManana} />

            <ChoferQrScanner />

            {routeGroups.map((group) => (
              <section key={group.id} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h2 className="text-sm font-bold">
                      {view.rutaCount > 1 ? `Ruta ${group.index + 1}` : "Paradas pendientes"}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {group.envios.length}{" "}
                      {group.envios.length === 1 ? "parada pendiente" : "paradas pendientes"}
                    </p>
                  </div>
                  {view.rutaCount > 1 && (
                    <span className="rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
                      {group.id.slice(0, 6).toUpperCase()}
                    </span>
                  )}
                </div>

                {group.envios.map(renderParada)}
              </section>
            ))}

            {pendientes.length === 0 && view.envios.length > 0 ? (
              <section className="surface-card p-5 text-center">
                <CheckCircle2 className="mx-auto size-8 text-emerald-400" />
                <p className="mt-2 font-semibold">No quedan paradas pendientes</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {fromCache
                    ? "Cuando vuelva la señal se envía todo y se cierra tu jornada."
                    : "Ya registraste todas las paradas de hoy."}
                </p>
              </section>
            ) : null}

            {cerradas.length > 0 ? (
              <section className="space-y-3">
                <button
                  type="button"
                  aria-expanded={completadasAbiertas}
                  onClick={() => setCompletadasAbiertas((v) => !v)}
                  className="interactive flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-card/60 px-4 text-left text-sm font-bold"
                >
                  <span>Completadas ({cerradas.length})</span>
                  <ChevronDown
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      completadasAbiertas && "rotate-180",
                    )}
                  />
                </button>
                {completadasAbiertas ? (
                  <div className="space-y-3">{cerradas.map(renderParada)}</div>
                ) : null}
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
