"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { Map, Loader2 } from "lucide-react";
import { geocodeEnvioIfMissing } from "@/app/admin/envios/detail-actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MapPoint } from "@/lib/map-utils";
import type { EstadoEnvio } from "@/generated/prisma/client";

const MapaEnvios = dynamic(
  () =>
    import("@/components/mapas/mapa-envios").then((m) => ({
      default: m.MapaEnvios,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
        Cargando mapa…
      </div>
    ),
  },
);

type Props = {
  envioId: string;
  lat: number | null;
  lng: number | null;
  label: string;
  estado: EstadoEnvio;
  height?: string;
};

/** Mapa cerrado por default — Leaflet solo al abrir. */
export function EnvioDetailMap({
  envioId,
  lat: initialLat,
  lng: initialLng,
  label,
  estado,
  height = "280px",
}: Props) {
  const [open, setOpen] = useState(false);
  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [pending, startTransition] = useTransition();
  const [triedGeocode, setTriedGeocode] = useState(false);

  function openMap() {
    setOpen(true);
    if (lat != null && lng != null) return;
    if (triedGeocode) return;

    startTransition(async () => {
      setTriedGeocode(true);
      const result = await geocodeEnvioIfMissing(envioId);
      if (result.ok) {
        setLat(result.lat);
        setLng(result.lng);
      }
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={openMap}
        className={cn(
          "flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-border/80 bg-muted/15 px-4 py-3 text-left transition hover:bg-muted/30",
        )}
      >
        <span className="text-sm text-muted-foreground">
          {lat != null && lng != null
            ? "Mapa listo — tocá para ver ubicación"
            : "Sin coords — al abrir intentamos ubicar"}
        </span>
        <span
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "pointer-events-none shrink-0 gap-1.5",
          )}
        >
          <Map className="size-4" aria-hidden />
          Ver mapa
        </span>
      </button>
    );
  }

  if (lat == null || lng == null) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-muted/30 px-4 text-sm text-muted-foreground"
        style={{ height }}
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Ubicando en el mapa…
          </>
        ) : (
          <>
            <span>Sin coordenadas</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Cerrar
            </button>
          </>
        )}
      </div>
    );
  }

  const points: MapPoint[] = [{ id: envioId, lat, lng, label, estado }];

  return (
    <div className="relative overflow-hidden rounded-xl border">
      <button
        type="button"
        onClick={() => setOpen(false)}
        className={cn(
          buttonVariants({ variant: "secondary", size: "sm" }),
          "absolute right-2 top-2 z-10 gap-1.5 shadow-sm",
        )}
      >
        Ocultar
      </button>
      <MapaEnvios points={points} height={height} showLegend={false} />
    </div>
  );
}
