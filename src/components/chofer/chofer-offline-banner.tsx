"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import {
  flushOfflineQueue,
  getOfflineCounts,
  discardAllPendingDeliveries,
} from "@/lib/chofer-offline/sync";
import { checkRealConnectivity } from "@/lib/chofer-offline/utils";

const RETRY_MS = 15_000;

/**
 * Solo avisa si no hay red o hay entregas/salidas pendientes.
 * GPS se sincroniza en silencio — el chofer no toca nada.
 */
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
            result.routeStartsSynced > 0 ||
            result.gpsSynced > 0;

          if (result.errors.length) {
            setLastError(result.errors[0] ?? "No se pudo sincronizar");
            if (!opts?.silent) {
              toast.error(result.errors[0]);
            }
          } else {
            setLastError(null);
            if (synced && !opts?.silent && (result.deliveriesSynced > 0 || result.routeStartsSynced > 0)) {
              toast.success(
                result.deliveriesSynced > 0
                  ? `${result.deliveriesSynced} entrega(s) sincronizada(s)`
                  : "Salida sincronizada",
              );
            }
            if (synced) router.refresh();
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

  /** Solo entregas/salidas cuentan para el banner (GPS = silencio). */
  const visiblePending = counts.deliveries + counts.routeStarts;
  const anyPending = visiblePending + counts.gps;

  useEffect(() => {
    if (!online || anyPending === 0) return;
    const id = window.setInterval(() => runSync({ silent: true }), RETRY_MS);
    return () => window.clearInterval(id);
  }, [online, anyPending, runSync]);

  // Online + sin entregas pendientes → no molestar (GPS se limpia solo)
  if (online && visiblePending === 0) return null;

  function manualSync() {
    startSync(async () => {
      syncingRef.current = true;
      try {
        const result = await flushOfflineQueue();
        await refresh();
        if (result.errors.length) {
          setLastError(result.errors[0] ?? "No se pudo sincronizar");
          toast.error(result.errors[0]);
        } else if (
          result.deliveriesSynced ||
          result.routeStartsSynced ||
          result.gpsSynced
        ) {
          setLastError(null);
          toast.success("Listo, ya quedó sincronizado");
          router.refresh();
        } else if (!online) {
          toast.message("Todavía sin señal");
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
          <CloudOff className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p className="font-medium leading-tight">
              {!online
                ? "Sin señal — las entregas se guardan solas"
                : "Hay entregas guardadas en el celular"}
            </p>
            <p className="text-xs opacity-80">
              {!online
                ? "Cuando vuelva la red se envían solas"
                : `${counts.deliveries} pendiente${counts.deliveries === 1 ? "" : "s"} — se envían solas`}
            </p>
            {lastError && visiblePending > 0 ? (
              <p className="mt-1 text-xs font-medium text-red-700/90 dark:text-red-300">
                {lastError}
              </p>
            ) : null}
          </div>
        </div>
        {visiblePending > 0 && online ? (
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
              Reintentar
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
                      ? `Sacaste ${r.discarded} del celular. Volvé a marcarlas si hace falta.`
                      : "Nada para sacar",
                  );
                  router.refresh();
                });
              }}
            >
              Descartar
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
