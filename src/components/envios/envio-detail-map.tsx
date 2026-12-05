"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Map, Loader2, MapPin, MapPinOff, Search } from "lucide-react";
import {
  corregirDireccionEnvio,
  geocodeEnvioIfMissing,
  guardarUbicacionManualEnvio,
} from "@/app/admin/envios/detail-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { cn } from "@/lib/utils";
import type { MapPoint } from "@/lib/map-utils";
import type { EstadoEnvio } from "@/generated/prisma/client";

function MapLoading() {
  return (
    <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
      <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
      Cargando mapa…
    </div>
  );
}

const MapaEnvios = dynamic(
  () =>
    import("@/components/mapas/mapa-envios").then((m) => ({
      default: m.MapaEnvios,
    })),
  { ssr: false, loading: MapLoading },
);

const UbicacionPickerMap = dynamic(
  () =>
    import("@/components/envios/ubicacion-picker-map").then((m) => ({
      default: m.UbicacionPickerMap,
    })),
  { ssr: false, loading: MapLoading },
);

type LatLng = { lat: number; lng: number };

type Props = {
  envioId: string;
  lat: number | null;
  lng: number | null;
  label: string;
  estado: EstadoEnvio;
  /** Dirección actual (para corregirla si no se pudo ubicar). */
  direccion?: string;
  /** Centro para marcar a mano (depósito de la logística o CABA). */
  centro?: LatLng;
  height?: string;
};

const CENTRO_DEFAULT: LatLng = { lat: -34.6037, lng: -58.3816 };

/** Mapa cerrado por default — Leaflet solo al abrir. */
export function EnvioDetailMap({
  envioId,
  lat: initialLat,
  lng: initialLng,
  label,
  estado,
  direccion: initialDireccion = "",
  centro = CENTRO_DEFAULT,
  height = "280px",
}: Props) {
  const router = useRouter();
  const { canWrite } = useAdminPanel();
  const [open, setOpen] = useState(false);
  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [pending, startTransition] = useTransition();
  const [triedGeocode, setTriedGeocode] = useState(false);
  const [buscandoInicial, setBuscandoInicial] = useState(false);
  /** Modo "marcar en el mapa": punto elegido (aún sin guardar). */
  const [marcando, setMarcando] = useState(false);
  const [punto, setPunto] = useState<LatLng | null>(null);
  const [direccion, setDireccion] = useState(initialDireccion);
  const [errorDireccion, setErrorDireccion] = useState<string | null>(null);

  const editable = canWrite && estado !== "ENTREGADO";
  const tieneCoords = lat != null && lng != null;

  function openMap() {
    setOpen(true);
    if (tieneCoords || triedGeocode) return;

    setTriedGeocode(true);
    setBuscandoInicial(true);
    startTransition(async () => {
      const result = await geocodeEnvioIfMissing(envioId);
      setBuscandoInicial(false);
      if (result.ok) {
        setLat(result.lat);
        setLng(result.lng);
        router.refresh();
      }
    });
  }

  function empezarAMarcar() {
    setPunto(tieneCoords ? { lat: lat!, lng: lng! } : null);
    setMarcando(true);
  }

  function guardarPunto() {
    if (!punto) return;
    startTransition(async () => {
      const result = await guardarUbicacionManualEnvio({
        envioId,
        lat: punto.lat,
        lng: punto.lng,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setLat(result.lat);
      setLng(result.lng);
      setMarcando(false);
      toast.success("Ubicación guardada");
      router.refresh();
    });
  }

  function buscarDireccion() {
    setErrorDireccion(null);
    startTransition(async () => {
      const result = await corregirDireccionEnvio({ envioId, direccion });
      if ("error" in result) {
        setErrorDireccion(result.error ?? "No se pudo ubicar");
        return;
      }
      setLat(result.lat);
      setLng(result.lng);
      toast.success("Dirección corregida y ubicada en el mapa");
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={openMap}
        className={cn(
          "flex w-full items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-left transition hover:bg-muted/30",
          tieneCoords
            ? "border-border/80 bg-muted/15"
            : "border-amber-500/50 bg-amber-500/5",
        )}
      >
        <span
          className={cn(
            "flex items-center gap-2 text-sm",
            tieneCoords
              ? "text-muted-foreground"
              : "font-medium text-amber-800 dark:text-amber-300",
          )}
        >
          {tieneCoords ? null : <MapPinOff className="size-4" aria-hidden />}
          {tieneCoords
            ? "Mapa listo — tocá para ver ubicación"
            : "Sin ubicación en el mapa — tocá para ubicarlo"}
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

  if (marcando) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Tocá el mapa donde va la entrega. Podés arrastrar el punto para
          ajustarlo.
        </p>
        <div className="overflow-hidden rounded-xl border">
          <UbicacionPickerMap
            center={centro}
            value={punto}
            onChange={setPunto}
            height={height}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMarcando(false)}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={guardarPunto}
            disabled={pending || !punto}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <MapPin className="size-4" aria-hidden />
            )}
            Guardar ubicación
          </Button>
        </div>
      </div>
    );
  }

  if (!tieneCoords && buscandoInicial) {
    return (
      <div
        className="flex items-center justify-center gap-2 rounded-xl border bg-muted/30 px-4 text-sm text-muted-foreground"
        style={{ height }}
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Ubicando en el mapa…
      </div>
    );
  }

  if (!tieneCoords) {
    return (
      <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
            <MapPinOff className="size-4" aria-hidden />
            No pudimos ubicar esta dirección en el mapa
          </p>
          <p className="text-muted-foreground">
            Sin ubicación no entra en la asignación automática y queda al
            final al optimizar la ruta.
            {editable
              ? " Corregí la dirección o marcá el punto a mano."
              : ""}
          </p>
        </div>

        {editable ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor={`dir-${envioId}`} className="text-xs">
                Dirección
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`dir-${envioId}`}
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      buscarDireccion();
                    }
                  }}
                  placeholder="Calle y número, localidad"
                  className="bg-background"
                  disabled={pending}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={buscarDireccion}
                  disabled={pending || direccion.trim().length < 4}
                  className="shrink-0"
                >
                  {pending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Search className="size-4" aria-hidden />
                  )}
                  Ubicar
                </Button>
              </div>
              {errorDireccion ? (
                <p className="text-xs text-destructive" role="alert">
                  {errorDireccion}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={empezarAMarcar}
                disabled={pending}
              >
                <MapPin className="size-4" aria-hidden />
                Marcar en el mapa
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cerrar
              </Button>
            </div>
          </>
        ) : (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cerrar
            </Button>
          </div>
        )}
      </div>
    );
  }

  const points: MapPoint[] = [{ id: envioId, lat: lat!, lng: lng!, label, estado }];

  return (
    <div className="relative overflow-hidden rounded-xl border">
      <div className="absolute right-2 top-2 z-[500] flex gap-1.5">
        {editable ? (
          <button
            type="button"
            onClick={empezarAMarcar}
            className={cn(
              buttonVariants({ variant: "secondary", size: "sm" }),
              "gap-1.5 shadow-sm",
            )}
          >
            <MapPin className="size-4" aria-hidden />
            Ajustar punto
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "gap-1.5 shadow-sm",
          )}
        >
          Ocultar
        </button>
      </div>
      <MapaEnvios points={points} height={height} showLegend={false} />
    </div>
  );
}
