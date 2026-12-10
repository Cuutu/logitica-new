"use client";

import { useEffect, useRef, useState } from "react";
import { queueGpsPing } from "@/lib/chofer-offline/sync";
import { isEffectivelyOnline } from "@/lib/chofer-offline/utils";
import { getGpsPermissionState } from "@/lib/chofer-offline/geolocation";
import { getSimulatedCoords, isLocationSimulationEnabled } from "@/lib/location";

const PING_MS = 30_000;

type Props = {
  rutaId: string;
  activo: boolean;
};

export function ChoferLocationTracker({ rutaId, activo }: Props) {
  const watchId = useRef<number | null>(null);
  const lastPing = useRef(0);
  const disabledByServer = useRef(false);
  const [denied, setDenied] = useState(false);

  const stopWatch = () => {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  };

  useEffect(() => {
    disabledByServer.current = false;
    if (!activo || !navigator.geolocation) {
      stopWatch();
      return;
    }

    void getGpsPermissionState().then((s) => setDenied(s === "denied"));

    async function ping(lat: number, lng: number, accuracy?: number) {
      if (disabledByServer.current) return;
      const now = Date.now();
      if (now - lastPing.current < PING_MS - 2000) return;
      lastPing.current = now;

      const at = new Date().toISOString();
      const payload = { lat, lng, accuracy, rutaId, at };

      const online = await isEffectivelyOnline();
      if (!online) {
        await queueGpsPing(payload);
        return;
      }

      try {
        const res = await fetch("/api/chofer/ubicacion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lat, lng, accuracy, rutaId }),
          keepalive: true,
        });
        if (res.status === 403) {
          const body = (await res.json().catch(() => null)) as {
            code?: string;
          } | null;
          if (body?.code === "GPS_DISABLED") {
            disabledByServer.current = true;
            stopWatch();
            return;
          }
          // Ruta no activa / sin permiso — no encolar basura
          return;
        }
        if (res.status === 401) return;
        if (!res.ok) throw new Error("ping failed");
      } catch {
        await queueGpsPing(payload);
      }
    }

    // Dev: pings con la ubicación simulada, así el mapa en vivo del admin
    // muestra lo mismo que se registra en las entregas. Nunca en producción.
    if (isLocationSimulationEnabled()) {
      const sim = getSimulatedCoords();
      void ping(sim.lat, sim.lng, sim.accuracy);
      const interval = setInterval(() => {
        void ping(sim.lat, sim.lng, sim.accuracy);
      }, PING_MS);
      return () => clearInterval(interval);
    }

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        setDenied(false);
        void ping(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setDenied(true);
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );

    return () => {
      stopWatch();
    };
  }, [activo, rutaId]);

  if (!denied) return null;

  return null;
}
