"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ParadaCard } from "@/components/chofer/parada-card";
import { SalirARutaButton } from "@/components/chofer/salir-a-ruta-button";
import { ChoferLocationTracker } from "@/components/chofer/chofer-location-tracker";
import { ChoferQrScanner } from "@/components/chofer/chofer-qr-scanner";
import type { ChoferDiaView } from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  applyLocalOverrides,
  cacheChoferDia,
  loadCachedChoferDia,
  CHOFER_ESTADO_LOCAL_EVENT,
  CHOFER_RUTA_INICIADA_EVENT,
  type LocalEstadoOverride,
} from "@/lib/chofer-offline/route-cache";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import { listPendingDeliveries } from "@/lib/chofer-offline/db";
import { isBrowserOnline } from "@/lib/chofer-offline/utils";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Clock3,
  Package,
  RefreshCw,
  Route as RouteIcon,
} from "lucide-react";

type Props = {
  initialDia: ChoferDiaView | null;
  choferNombre: string;
  ubicacionHabilitada: boolean;
};

export function ChoferRutaView({
  initialDia,
  choferNombre,
  ubicacionHabilitada,
}: Props) {
  const router = useRouter();
  const [dia, setDia] = useState<ChoferDiaView | null>(initialDia);
  const [fromCache, setFromCache] = useState(false);
  const [overrides, setOverrides] = useState<Map<string, EstadoEnvio>>(new Map());
  const [refreshing, startRefresh] = useTransition();

  const mergeOverrides = useCallback(
    (base: ChoferDiaView | null) => {
      if (!base) return null;
      return applyLocalOverrides(base, overrides);
    },
    [overrides],
  );

  const view = useMemo(() => mergeOverrides(dia), [dia, mergeOverrides]);

  useEffect(() => {
    if (initialDia) {
      void cacheChoferDia(initialDia);
      queueMicrotask(() => {
        setDia(initialDia);
        setFromCache(false);
      });
    }
  }, [initialDia]);

  useEffect(() => {
    if (!isBrowserOnline() && !dia) {
      void loadCachedChoferDia().then((cached) => {
        if (cached) {
          setDia(cached);
          setFromCache(true);
        }
      });
    }
  }, [dia]);

  /** Cola offline → overrides locales (progreso 1/5 aunque server diga 0). */
  useEffect(() => {
    async function hydrateQueue() {
      const pending = await listPendingDeliveries();
      setOverrides((prev) => {
        const next = new Map(prev);
        for (const [id, estado] of prev) {
          if (
            (estado === "ENTREGADO" || estado === "FALLIDO") &&
            !pending.some((p) => p.envioId === id)
          ) {
            const server = dia?.envios.find((e) => e.id === id);
            if (server && server.estado === estado) next.delete(id);
          }
        }
        for (const p of pending) {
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
    const onEstado = (e: Event) => {
      const detail = (e as CustomEvent<LocalEstadoOverride>).detail;
      if (!detail?.envioId) return;
      setOverrides((prev) => {
        const next = new Map(prev);
        next.set(detail.envioId, detail.estado);
        return next;
      });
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
    window.addEventListener(CHOFER_RUTA_INICIADA_EVENT, onRutaIniciada);
    return () => {
      window.removeEventListener(CHOFER_ESTADO_LOCAL_EVENT, onEstado);
      window.removeEventListener(CHOFER_RUTA_INICIADA_EVENT, onRutaIniciada);
    };
  }, []);

  const trackerRutaId =
    view?.paradaActiva?.rutaId ?? view?.primaryRutaId ?? "";

  const asignadoIds =
    view?.envios.filter((e) => e.estado === "ASIGNADO").map((e) => e.id) ?? [];

  const routeGroups =
    view?.rutas.map((ruta, index) => ({
      id: ruta.id,
      index,
      envios: view.envios.filter((envio) => envio.rutaId === ruta.id),
    })) ?? [];

  const firstName = choferNombre.trim().split(/\s+/)[0] || choferNombre;

  function refreshDay() {
    startRefresh(() => router.refresh());
  }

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
                  : view
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                    : "border-border bg-card text-muted-foreground",
              )}
            >
              {view?.rutaIniciada ? (
                <RouteIcon className="size-3.5" />
              ) : view ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Clock3 className="size-3.5" />
              )}
              {view?.rutaIniciada ? "En recorrido" : view ? "Lista" : "Sin rutas"}
            </span>
          </div>

          {fromCache && (
            <p className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-100">
              Ruta guardada en el celular — puede no estar al día
            </p>
          )}
        </header>

        {!view ? (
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

            <ChoferQrScanner />

            {routeGroups.map((group) => (
              <section key={group.id} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h2 className="text-sm font-bold">
                      {view.rutaCount > 1 ? `Ruta ${group.index + 1}` : "Paradas de hoy"}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {group.envios.length} {group.envios.length === 1 ? "parada" : "paradas"}
                    </p>
                  </div>
                  {view.rutaCount > 1 && (
                    <span className="rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
                      {group.id.slice(0, 6).toUpperCase()}
                    </span>
                  )}
                </div>

                {group.envios.map((envio) => (
                  <ParadaCard
                    key={envio.id}
                    parada={{
                      id: envio.id,
                      destinatario: envio.destinatario,
                      direccion: envio.direccion,
                      telefono: envio.telefono,
                      estado: envio.estado,
                      orden: envio.ordenDisplay,
                      notasEntrega: envio.notasEntrega,
                      ventanaDesde: envio.ventanaDesde,
                      ventanaHasta: envio.ventanaHasta,
                    }}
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
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
