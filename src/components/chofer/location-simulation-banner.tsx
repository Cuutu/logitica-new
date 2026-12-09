"use client";

import { getLocationSimulationStatus } from "@/lib/location";

/**
 * Franja fija mientras la ubicación simulada está activa (ver src/lib/location.ts).
 * Se renderiza en el layout de /chofer, así aparece en todas las pantallas.
 */
export function LocationSimulationBanner() {
  const status = getLocationSimulationStatus();
  if (!status.enabled) return null;

  const hasta = status.until
    ? status.until.toLocaleDateString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-amber-400 px-4 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))] text-center text-black"
    >
      <p className="text-xs font-bold tracking-wide">
        UBICACIÓN SIMULADA — ENTORNO DE PRUEBA
      </p>
      {hasta ? (
        <p className="text-[10px] font-medium">Se apaga sola después del {hasta}</p>
      ) : null}
    </div>
  );
}
