"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";
import { flushOfflineQueue, getOfflineCounts } from "@/lib/chofer-offline/sync";
import { checkRealConnectivity } from "@/lib/chofer-offline/utils";

export function ChoferOfflineBanner() {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [counts, setCounts] = useState({ gps: 0, deliveries: 0, routeStarts: 0 });
  const [syncing, startSync] = useTransition();

  const refresh = useCallback(async () => {
    const browserOnline = navigator.onLine;
    const realOnline = browserOnline ? await checkRealConnectivity() : false;
    setOnline(realOnline);
    setCounts(await getOfflineCounts());
  }, []);

  useEffect(() => {
    void refresh();

    const runSync = () => {
      startSync(async () => {
        const result = await flushOfflineQueue();
        await refresh();
        if (
          result.deliveriesSynced > 0 ||
          result.gpsSynced > 0 ||
          result.routeStartsSynced > 0
        ) {
          toast.success(
            `Sincronizado: ${result.deliveriesSynced} entrega(s), ${result.gpsSynced} GPS, ${result.routeStartsSynced} salida(s)`,
          );
          router.refresh();
        }
        if (result.errors.length) {
          toast.error(result.errors[0]);
        }
      });
    };

    const onOnline = () => {
      void refresh().then(() => runSync());
    };

    const onOffline = () => {
      setOnline(false);
      void refresh();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_CHANGED_EVENT, refresh);

    if (navigator.onLine) {
      void getOfflineCounts().then((c) => {
        if (c.gps + c.deliveries + c.routeStarts > 0) runSync();
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_CHANGED_EVENT, refresh);
    };
  }, [refresh, router]);

  const pending = counts.gps + counts.deliveries + counts.routeStarts;
  if (online && pending === 0) return null;

  function manualSync() {
    startSync(async () => {
      const result = await flushOfflineQueue();
      await refresh();
      if (result.deliveriesSynced || result.gpsSynced || result.routeStartsSynced) {
        toast.success("Datos sincronizados");
        router.refresh();
      } else if (result.errors.length) {
        toast.error(result.errors[0]);
      } else if (!online) {
        toast.message("Sin conexión estable");
      } else {
        toast.message("Nada pendiente");
      }
    });
  }

  return (
    <div
      className={`sticky top-0 z-40 border-b px-4 py-2.5 text-sm ${
        online
          ? "border-amber-200 bg-amber-50 text-amber-950"
          : "border-orange-300 bg-orange-50 text-orange-950"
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
                ? `${counts.deliveries} entrega(s), ${counts.gps} GPS, ${counts.routeStarts} salida(s)`
                : "Volvé a tener señal para enviar"}
            </p>
          </div>
        </div>
        {pending > 0 && online && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 border-current/30 bg-white/60"
            disabled={syncing}
            onClick={manualSync}
          >
            <RefreshCw className={`mr-1 size-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync
          </Button>
        )}
      </div>
    </div>
  );
}
