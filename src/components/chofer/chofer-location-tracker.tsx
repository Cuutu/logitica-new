"use client";

import { useEffect, useRef, useState } from "react";
import { queueGpsPing } from "@/lib/chofer-offline/sync";
import { isEffectivelyOnline } from "@/lib/chofer-offline/utils";
import { getGpsPermissionState } from "@/lib/chofer-offline/geolocation";

const PING_MS = 30_000;

type Props = {
  rutaId: string;
  activo: boolean;
};

export function ChoferLocationTracker({ rutaId, activo }: Props) {
  const watchId = useRef<number | null>(null);
  const lastPing = useRef(0);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!activo || !navigator.geolocation) return;

    void getGpsPermissionState().then((s) => setDenied(s === "denied"));

    async function ping(lat: number, lng: number, accuracy?: number) {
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
        if (!res.ok) throw new Error("ping failed");
      } catch {
        await queueGpsPing(payload);
      }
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
      if (watchId.current != null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
    };
  }, [activo, rutaId]);

  if (!denied) return null;

  return null;
}
