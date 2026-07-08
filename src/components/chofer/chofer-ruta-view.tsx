"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { signOutChofer } from "@/app/chofer/actions";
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
import { isBrowserOnline } from "@/lib/chofer-offline/utils";
import { Package, History, Settings } from "lucide-react";

type Props = {
  initialDia: ChoferDiaView | null;
  choferNombre: string;
};

export function ChoferRutaView({ initialDia, choferNombre }: Props) {
  const [dia, setDia] = useState<ChoferDiaView | null>(initialDia);
  const [fromCache, setFromCache] = useState(false);
  const [overrides, setOverrides] = useState<Map<string, EstadoEnvio>>(new Map());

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
      setDia(initialDia);
      setFromCache(false);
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
    window.addEventListener(OFFLINE_CHANGED_EVENT, onEstado);
    return () => {
      window.removeEventListener(CHOFER_ESTADO_LOCAL_EVENT, onEstado);
      window.removeEventListener(CHOFER_RUTA_INICIADA_EVENT, onRutaIniciada);
      window.removeEventListener(OFFLINE_CHANGED_EVENT, onEstado);
    };
  }, []);

  const trackerRutaId =
    view?.paradaActiva?.rutaId ?? view?.primaryRutaId ?? "";

  const asignadoIds =
    view?.envios.filter((e) => e.estado === "ASIGNADO").map((e) => e.id) ?? [];

  return (
    <div className="min-h-dvh overscroll-contain-y bg-gradient-to-b from-teal-50/80 to-background pb-safe">
      {view?.rutaIniciada && trackerRutaId && (
        <ChoferLocationTracker rutaId={trackerRutaId} activo />
      )}

      <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-10 pt-6">
        <header className="mb-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Package className="size-4" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-none">Mi ruta</h1>
                <p className="text-xs text-muted-foreground">
                  {choferNombre}
                  {view && view.rutaCount > 1 && (
                    <span className="ml-1 text-primary">
                      · {view.rutaCount} rutas acopladas
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" render={<Link href="/chofer/historial" />}>
                <History className="size-4" />
              </Button>
              <Button variant="ghost" size="sm" render={<Link href="/chofer/ajustes" />}>
                <Settings className="size-4" />
              </Button>
              <form action={signOutChofer}>
                <Button type="submit" variant="ghost" size="sm">
                  Salir
                </Button>
              </form>
            </div>
          </div>

          {fromCache && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-950">
              Ruta guardada en el celular — puede no estar al día
            </p>
          )}

          {view && (
            <div className="surface-card p-4">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-muted-foreground">Progreso</span>
                <span className="font-semibold tabular-nums">
                  {view.completadas}/{view.envios.length}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${view.progress}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {!view ? (
          <div className="surface-muted flex flex-1 flex-col items-center justify-center p-10 text-center">
            <Package className="mb-3 size-10 text-muted-foreground/40" />
            <p className="font-medium text-muted-foreground">Sin ruta activa hoy</p>
            <p className="mt-1 text-sm text-muted-foreground/80">
              Contactá al operador
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <ChoferQrScanner />

            {view.puedeIniciar && (
              <div className="overflow-hidden rounded-2xl border-2 border-primary/20 bg-primary/5 p-4 shadow-sm">
                <p className="mb-3 text-center text-sm text-muted-foreground">
                  {view.envios.filter((e) => e.estado === "ASIGNADO").length} paradas
                  {view.rutaIniciada ? " nuevas" : " listas"}
                  {view.rutaCount > 1 && ` · ${view.rutaCount} rutas unificadas`}
                </p>
                <SalirARutaButton asignadoIds={asignadoIds} />
              </div>
            )}

            {view.envios.map((envio) => (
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
          </div>
        )}
      </div>
    </div>
  );
}
