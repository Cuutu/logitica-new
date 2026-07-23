"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import { flushOfflineQueue, getOfflineCounts, discardAllPendingDeliveries } from "@/lib/chofer-offline/sync";
import { checkRealConnectivity } from "@/lib/chofer-offline/utils";

const RETRY_MS = 20_000;

export function ChoferOfflineBanner() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [counts, setCounts] = useState({ gps: 0, deliveries: 0, routeStarts: 0 });
  const [lastError, setLastError] = useState<string | null>(null);
  const [syncing, startSync] = useTransition();
  const syncingRef = useRef(false);

  const refresh = useCallback(async () => {
    const browserOnline = navigator.onLine;
    const realOnline = browserOnline ? await checkRealConnectivity() : false;
    setOnline(realOnline);
    setCounts(await getOfflineCounts());
    return realOnline;
  }, []);

  const runSync = useCallback(
    (opts?: { silent?: boolean }) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      startSync(async () => {
        try {
          const result = await flushOfflineQueue();
          await refresh();

          const synced =
            result.deliveriesSynced > 0 ||
            result.gpsSynced > 0 ||
            result.routeStartsSynced > 0;

          if (synced) {
            setLastError(null);
            if (!opts?.silent) {
              toast.success(
                `Sincronizado: ${result.deliveriesSynced} entrega(s), ${result.gpsSynced} GPS, ${result.routeStartsSynced} salida(s)`,
              );
            }
            router.refresh();
          }

          if (result.errors.length) {
            setLastError(result.errors[0] ?? "Error al sincronizar");
            if (!opts?.silent) {
              toast.error(result.errors[0]);
            }
          } else if (synced) {
            setLastError(null);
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
        if (isOnline) runSync();
      });
    };

    const onOffline = () => {
      setOnline(false);
      void refresh();
    };

    /** Al encolar entrega/GPS → intentar sync ya (antes solo refrescaba el contador). */
    const onQueueChanged = () => {
      void refresh().then((isOnline) => {
        if (isOnline) runSync({ silent: false });
      });
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_CHANGED_EVENT, onQueueChanged);

    if (navigator.onLine) {
      void getOfflineCounts().then((c) => {
        if (c.gps + c.deliveries + c.routeStarts > 0) runSync();
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_CHANGED_EVENT, onQueueChanged);
    };
  }, [refresh, runSync]);

  const pending = counts.gps + counts.deliveries + counts.routeStarts;

  useEffect(() => {
    if (!online || pending === 0) return;
    const id = window.setInterval(() => runSync({ silent: true }), RETRY_MS);
    return () => window.clearInterval(id);
  }, [online, pending, runSync]);

  if (online && pending === 0 && !lastError) return null;
  if (online && pending === 0) return null;

  function manualSync() {
    startSync(async () => {
      syncingRef.current = true;
      try {
        const result = await flushOfflineQueue();
        await refresh();
        if (
          result.deliveriesSynced ||
          result.gpsSynced ||
          result.routeStartsSynced
        ) {
          setLastError(null);
          toast.success("Datos sincronizados");
          router.refresh();
        } else if (result.errors.length) {
          setLastError(result.errors[0] ?? "Error al sincronizar");
          toast.error(result.errors[0]);
        } else if (!online) {
          toast.message("Sin conexión estable");
        } else {
          toast.message("Nada pendiente");
        }
      } finally {
        syncingRef.current = false;
      }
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
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {online ? (
            <Wifi className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CloudOff className="mt-0.5 size-4 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-medium leading-tight">
              {!online
                ? "Sin conexión — se guarda en el celular"
                : "Pendiente de sincronizar"}
            </p>
            <p className="text-xs opacity-80">
              {pending > 0
                ? `${counts.deliveries} en el celu · 0 en servidor hasta que Sync ande`
                : "Volvé a tener señal para enviar"}
            </p>
            {lastError ? (
              <p className="mt-1 text-xs font-medium text-red-700/90 dark:text-red-300">
                {lastError}
              </p>
            ) : null}
          </div>
        </div>
        {pending > 0 && online && (
          <div className="flex shrink-0 flex-col gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-current/30 bg-white/60 dark:bg-black/20"
              disabled={syncing}
              onClick={manualSync}
            >
              <RefreshCw
                className={`mr-1 size-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              Sync
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 text-xs text-amber-900/80 dark:text-amber-200/80"
              disabled={syncing}
              onClick={() => {
                startSync(async () => {
                  const r = await discardAllPendingDeliveries();
                  setLastError(null);
                  await refresh();
                  toast.message(
                    r.discarded
                      ? `Descartaste ${r.discarded} entrega(s) local(es). Volvé a marcarlas.`
                      : "Nada para descartar",
                  );
                  router.refresh();
                });
              }}
            >
              Descartar
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
