"use client";

import { Check, MapPin, Truck, X } from "lucide-react";
import { EstadoBadge } from "@/components/envios/estado-badge";
import type { MapPoint } from "@/lib/map-utils";
import { cn } from "@/lib/utils";

function splitAddress(addr: string) {
  const parts = addr
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return { line1: parts[0]!, line2: parts.slice(1).join(", ") };
  }
  return { line1: addr, line2: null as string | null };
}

export function MapMarkerDetailContent({
  point,
  selected,
  onClose,
  className,
}: {
  point: MapPoint;
  selected: boolean;
  onClose: () => void;
  className?: string;
}) {
  const address = point.sublabel ? splitAddress(point.sublabel) : null;

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            {selected ? (
              <span
                className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary"
                aria-label="Seleccionado"
                title="Seleccionado"
              >
                <Check className="size-3" strokeWidth={2.75} aria-hidden />
              </span>
            ) : null}
            <h3 className="min-w-0 truncate text-[15px] font-semibold leading-snug text-foreground">
              {point.label ?? "Envío"}
            </h3>
          </div>
          {point.estado ? (
            <div className="mt-1.5">
              <EstadoBadge estado={point.estado} className="max-w-none" />
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {point.orden != null ? (
            <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-border/60 bg-muted/50 px-2 text-xs font-semibold tabular-nums text-foreground">
              #{point.orden}
            </span>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            aria-label="Cerrar"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {address ? (
        <div className="mt-3 flex gap-2">
          <MapPin
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
              {address.line1}
            </p>
            {address.line2 ? (
              <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">
                {address.line2}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-2">
        <Truck
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden
        />
        {point.choferNombre ? (
          <p className="text-sm text-muted-foreground">
            Asignado a{" "}
            <span className="font-semibold text-foreground">
              {point.choferNombre}
            </span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Sin chofer asignado</p>
        )}
      </div>
    </div>
  );
}

/** Bottom sheet mobile — dentro del contenedor del mapa. */
export function MapMarkerBottomSheet({
  point,
  selected,
  onClose,
  liftForToolbar = false,
}: {
  point: MapPoint;
  selected: boolean;
  onClose: () => void;
  /** Deja espacio para la toolbar de selección flotante. */
  liftForToolbar?: boolean;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 z-[1000] px-3 md:hidden",
        liftForToolbar
          ? "bottom-[5.25rem] pb-0 max-[380px]:bottom-[6.75rem]"
          : "bottom-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
      )}
      role="dialog"
      aria-modal="true"
      aria-label="Detalle del envío"
    >
      <div className="pointer-events-auto rounded-t-[18px] border border-border/70 bg-card shadow-[0_-8px_32px_rgba(0,0,0,0.45)]">
        <div className="flex justify-center pt-2.5" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-muted-foreground/35" />
        </div>
        <div className="px-4 pb-4 pt-2">
          <MapMarkerDetailContent
            point={point}
            selected={selected}
            onClose={onClose}
          />
        </div>
      </div>
    </div>
  );
}

/** Popover desktop anclado al marcador (coords de contenedor). */
export function MapMarkerDesktopPopover({
  point,
  selected,
  onClose,
  left,
  top,
}: {
  point: MapPoint;
  selected: boolean;
  onClose: () => void;
  left: number;
  top: number;
}) {
  return (
    <div
      className="pointer-events-none absolute z-[1000] hidden md:block"
      style={{
        left,
        top,
        transform: "translate(-50%, calc(-100% - 14px))",
      }}
      role="dialog"
      aria-label="Detalle del envío"
    >
      <div className="pointer-events-auto w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border/70 bg-card p-4 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
        <MapMarkerDetailContent
          point={point}
          selected={selected}
          onClose={onClose}
        />
      </div>
      <div
        className="pointer-events-none absolute left-1/2 top-full -mt-px -translate-x-1/2"
        aria-hidden
      >
        <div className="size-3 rotate-45 border-r border-b border-border/70 bg-card" />
      </div>
    </div>
  );
}
