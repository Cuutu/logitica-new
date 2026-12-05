"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/chofer/confirm-dialog";
import {
  OFFLINE_CHANGED_EVENT,
  type PendingDelivery,
} from "@/lib/chofer-offline/types";
import {
  flushOfflineQueue,
  getOfflineCounts,
  discardAllPendingDeliveries,
  discardPendingDeliveryById,
  listFailedDeliveries,
} from "@/lib/chofer-offline/sync";
import { checkRealConnectivity } from "@/lib/chofer-offline/utils";

const RETRY_MS = 15_000;

type Counts = Awaited<ReturnType<typeof getOfflineCounts>>;

type Confirmacion =
  | { tipo: "uno"; item: PendingDelivery }
  | { tipo: "todo"; total: number }
  | null;

/**
 * Solo avisa si no hay red, hay entregas/salidas pendientes o alguna fue rechazada.
 * GPS se sincroniza en silencio — el chofer no toca nada.
 */
export function ChoferOfflineBanner() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [counts, setCounts] = useState<Counts>({
    gps: 0,
    deliveries: 0,
    failedDeliveries: 0,
    routeStarts: 0,
  });
  const [fallidas, setFallidas] = useState<PendingDelivery[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);
  const [syncing, startSync] = useTransition();
  const syncingRef = useRef(false);

  const refresh = useCallback(async () => {
    const browserOnline = navigator.onLine;
    const realOnline = browserOnline ? await checkRealConnectivity() : false;
    setOnline(realOnline);
    try {
      const [c, f] = await Promise.all([getOfflineCounts(), listFailedDeliveries()]);
      setCounts(c);
      setFallidas(f);
    } catch {
      /* IndexedDB no disponible */
    }
    return realOnline;
  }, []);

  const runSync = useCallback(
    (opts?: { silent?: boolean; includeFailed?: boolean }) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      startSync(async () => {
        try {
          const result = await flushOfflineQueue({
            includeFailed: opts?.includeFailed,
          });
          const isOnline = await refresh();

          const synced = result.deliveriesSynced > 0 || result.routeStartsSynced > 0;

          if (result.errors.length) {
            setLastError(result.errors[0] ?? "No se pudo sincronizar");
            if (!opts?.silent) toast.error(result.errors[0]);
          } else if (!result.offline) {
            setLastError(null);
          }

          if (synced) {
            if (!opts?.silent) {
              toast.success(
                result.deliveriesSynced > 0
                  ? `${result.deliveriesSynced} entrega(s) sincronizada(s)`
                  : "Salida sincronizada",
              );
            }
            router.refresh();
          } else if (!opts?.silent && (!isOnline || result.offline)) {
            toast.message("Todavía sin señal");
          }
        } finally {
          syncingRef.current = false;
        }
      });
    },
    [refresh, router],
  );

  useEffect(() => {
    queueMicrotask(() => void refresh());

    const onOnline = () => {
      void refresh().then((isOnline) => {
        if (isOnline) runSync({ silent: true });
      });
    };

    const onOffline = () => {
      setOnline(false);
      void refresh();
    };

    const onQueueChanged = () => {
      void refresh().then((isOnline) => {
        if (isOnline) runSync({ silent: true });
      });
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_CHANGED_EVENT, onQueueChanged);

    if (navigator.onLine) {
      void getOfflineCounts().then((c) => {
        if (c.gps + c.deliveries + c.routeStarts > 0) {
          runSync({ silent: true });
        }
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_CHANGED_EVENT, onQueueChanged);
    };
  }, [refresh, runSync]);

  /** Lo que se reintenta solo (las rechazadas esperan al chofer). */
  const autoPending = counts.deliveries + counts.routeStarts + counts.gps;
  const visiblePending = counts.deliveries + counts.routeStarts;
  const totalEntregasGuardadas = counts.deliveries + counts.failedDeliveries;

  useEffect(() => {
    if (!online || autoPending === 0) return;
    const id = window.setInterval(() => runSync({ silent: true }), RETRY_MS);
    return () => window.clearInterval(id);
  }, [online, autoPending, runSync]);

  // Online + nada pendiente ni rechazado → no molestar (GPS se limpia solo)
  if (online && visiblePending === 0 && fallidas.length === 0) return null;

  function confirmarDescarte() {
    const actual = confirmacion;
    if (!actual) return;
    startSync(async () => {
      if (actual.tipo === "uno") {
        const r = await discardPendingDeliveryById(actual.item.id);
        if ("error" in r && r.error) toast.error(r.error);
        else toast.message(`Descartaste la de ${actual.item.destinatario}. Volvé a marcarla.`);
      } else {
        const r = await discardAllPendingDeliveries();
        toast.message(
          r.discarded
            ? `Sacaste ${r.discarded} del celular. Volvé a marcarlas si hace falta.`
            : "Nada para sacar",
        );
      }
      setConfirmacion(null);
      setLastError(null);
      await refresh();
      router.refresh();
    });
  }

  return (
    <div
      className={`sticky top-0 z-40 border-b px-4 py-2.5 text-sm ${
        online
          ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950 dark:text-amber-100"
          : "border-orange-300 bg-orange-50 text-orange-950 dark:border-orange-800/60 dark:bg-orange-950 dark:text-orange-100"
      }`}
    >
      <div className="mx-auto max-w-lg space-y-2">
        {!online || visiblePending > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <CloudOff className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium leading-tight">
                  {!online
                    ? "Sin señal — las entregas se guardan en el celular"
                    : `${counts.deliveries} entrega${counts.deliveries === 1 ? "" : "s"} guardada${counts.deliveries === 1 ? "" : "s"} en el celular`}
                </p>
                <p className="text-xs opacity-80">
                  {!online
                    ? "Cuando vuelva la señal se envían solas"
                    : "Se envían solas. Si tarda, tocá Reintentar."}
                </p>
                {lastError && visiblePending > 0 ? (
                  <p className="mt-1 text-xs font-medium text-red-700/90 dark:text-red-300">
                    {lastError}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {fallidas.length > 0 ? (
          <div className="space-y-1.5 rounded-lg border border-red-300/60 bg-red-50/80 p-2 text-red-950 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-100">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <AlertCircle className="size-3.5 shrink-0" />
              {fallidas.length === 1
                ? "1 registro no se pudo guardar en el sistema"
                : `${fallidas.length} registros no se pudieron guardar en el sistema`}
            </p>
            <ul className="space-y-1.5">
              {fallidas.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-xs leading-5">
                    <span className="font-semibold">
                      {item.destinatario}
                      {item.estado === "FALLIDO" ? " (no entregado)" : ""}:
                    </span>{" "}
                    {item.lastError ?? "Error desconocido"}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 border-current/30 bg-white/60 dark:bg-black/20"
                    disabled={syncing}
                    onClick={() => setConfirmacion({ tipo: "uno", item })}
                  >
                    Descartar
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {online && (visiblePending > 0 || fallidas.length > 0) ? (
          <div className="flex items-center justify-end gap-2">
            {counts.deliveries > 0 || fallidas.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 text-xs text-amber-900/80 dark:text-amber-200/80"
                disabled={syncing}
                onClick={() =>
                  setConfirmacion({ tipo: "todo", total: totalEntregasGuardadas })
                }
              >
                {totalEntregasGuardadas > 1 ? "Descartar todo" : "Descartar"}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-current/30 bg-white/60 dark:bg-black/20"
              disabled={syncing}
              onClick={() => runSync({ includeFailed: true })}
            >
              <RefreshCw className={`mr-1 size-3.5 ${syncing ? "animate-spin" : ""}`} />
              Reintentar
            </Button>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmacion != null}
        onOpenChange={(open) => {
          if (!open) setConfirmacion(null);
        }}
        destructive
        pending={syncing}
        title={
          confirmacion?.tipo === "uno"
            ? `¿Descartar el registro de ${confirmacion.item.destinatario}?`
            : confirmacion?.tipo === "todo" && confirmacion.total > 1
              ? `¿Descartar los ${confirmacion.total} registros guardados?`
              : "¿Descartar el registro guardado?"
        }
        description={
          confirmacion?.tipo === "uno"
            ? "Se borra del celular (con su foto) y NO queda registrado en el sistema. La parada vuelve a quedar pendiente para que la marques de nuevo."
            : "Se borran del celular (con sus fotos) y NO quedan registrados en el sistema. Vas a tener que volver a marcar esas paradas."
        }
        confirmLabel={confirmacion?.tipo === "uno" ? "Descartar" : "Descartar todo"}
        onConfirm={confirmarDescarte}
      />
    </div>
  );
}
