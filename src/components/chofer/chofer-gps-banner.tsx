"use client";

import { useEffect, useState } from "react";
import { MapPinOff } from "lucide-react";
import {
  getGpsPermissionState,
  type GpsPermissionState,
} from "@/lib/chofer-offline/geolocation";

export function ChoferGpsBanner() {
  const [state, setState] = useState<GpsPermissionState | null>(null);

  useEffect(() => {
    void getGpsPermissionState().then(setState);

    let perm: PermissionStatus | null = null;
    const refresh = () => void getGpsPermissionState().then(setState);

    void navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        perm = p;
        p.addEventListener("change", refresh);
      })
      .catch(() => undefined);

    return () => {
      perm?.removeEventListener("change", refresh);
    };
  }, []);

  if (!state || state === "granted" || state === "prompt") return null;

  return (
    <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-950 dark:border-red-900/60 dark:bg-red-950 dark:text-red-100">
      <div className="mx-auto flex max-w-lg items-center gap-2">
        <MapPinOff className="size-4 shrink-0" />
        <p className="text-xs leading-snug">
          {state === "unsupported"
            ? "Este dispositivo no tiene GPS"
            : "Ubicación bloqueada — activala en ajustes del navegador para tracking y entregas"}
        </p>
      </div>
    </div>
  );
}
