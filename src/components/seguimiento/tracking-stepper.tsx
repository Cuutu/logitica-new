"use client";

import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  SEGUIMIENTO_TIMELINE,
  SEGUIMIENTO_STATUS_COPY,
} from "@/lib/seguimiento-copy";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

const ORDER = SEGUIMIENTO_TIMELINE.map((s) => s.estado);

const SHORT: Record<string, string> = {
  PENDIENTE: "Recibido",
  ASIGNADO: "Asignado",
  EN_CAMINO: "En camino",
  ENTREGADO: "Entregado",
};

export function TrackingStepper({
  estadoActual,
  detail,
}: {
  estadoActual: EstadoEnvio;
  /** Reemplaza el texto genérico (ej. FALLIDO nombrando a la tienda). */
  detail?: string;
}) {
  if (
    estadoActual === "FALLIDO" ||
    estadoActual === "REPROGRAMADO" ||
    estadoActual === "CANCELADO"
  ) {
    const copy = SEGUIMIENTO_STATUS_COPY[estadoActual];
    return (
      <div
        className={cn(
          "rounded-2xl border px-3.5 py-3 backdrop-blur-xl",
          estadoActual === "FALLIDO"
            ? "border-red-400/25 bg-red-500/10"
            : estadoActual === "CANCELADO"
              ? "border-zinc-400/25 bg-zinc-500/10"
              : "border-amber-400/25 bg-amber-500/10",
        )}
      >
        <p
          className={cn(
            "text-sm font-semibold",
            estadoActual === "FALLIDO"
              ? "text-red-300"
              : estadoActual === "CANCELADO"
                ? "text-zinc-200"
                : "text-amber-200",
          )}
        >
          {copy.label}
        </p>
        <p className="mt-1 text-xs text-white/55">{detail ?? copy.detail}</p>
      </div>
    );
  }

  const currentIdx = Math.max(0, ORDER.indexOf(estadoActual));

  return (
    <ol className="grid grid-cols-4 gap-1">
      {SEGUIMIENTO_TIMELINE.map((step, i) => {
        const done = i <= currentIdx;
        const active = i === currentIdx;
        const prevDone = i > 0 && i - 1 < currentIdx;

        return (
          <li key={step.estado} className="relative flex flex-col items-center text-center">
            {i > 0 ? (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[-50%] right-[50%] top-[9px] h-px",
                  prevDone || done ? "bg-[#05BA75]/55" : "bg-white/12",
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative z-[1] flex size-[18px] items-center justify-center rounded-full transition-colors",
                done ? "bg-[#05BA75] text-[#04150f]" : "bg-white/10 text-transparent",
                active && "size-5 ring-[3px] ring-[#05BA75]/30 motion-safe:animate-pulse",
              )}
            >
              {done && i < currentIdx ? (
                <Check className="size-2.5 stroke-[3px]" aria-hidden />
              ) : null}
              {active ? <span className="sr-only">Actual</span> : null}
            </span>
            <p
              className={cn(
                "mt-1.5 max-w-full truncate text-[10px] leading-tight",
                active
                  ? "font-semibold text-white"
                  : done
                    ? "text-white/55"
                    : "text-white/28",
              )}
            >
              {SHORT[step.estado] ?? step.label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
