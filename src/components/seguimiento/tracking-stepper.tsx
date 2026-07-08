import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  ESTADO_ENVIO_LABELS,
  ESTADO_ENVIO_ORDER,
  ESTADO_ENVIO_STYLE,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export function TrackingStepper({ estadoActual }: { estadoActual: EstadoEnvio }) {
  if (estadoActual === "FALLIDO" || estadoActual === "REPROGRAMADO") {
    const style = ESTADO_ENVIO_STYLE[estadoActual];
    return (
      <div
        className={cn(
          "rounded-xl border px-4 py-3 text-center text-sm font-medium",
          style.bg,
          style.text,
        )}
      >
        {ESTADO_ENVIO_LABELS[estadoActual]}
      </div>
    );
  }

  const currentIdx = ESTADO_ENVIO_ORDER.indexOf(
    ESTADO_ENVIO_ORDER.includes(estadoActual as (typeof ESTADO_ENVIO_ORDER)[number])
      ? (estadoActual as (typeof ESTADO_ENVIO_ORDER)[number])
      : "PENDIENTE",
  );

  return (
    <div className="flex items-center justify-between gap-1">
      {ESTADO_ENVIO_ORDER.map((estado, i) => {
        const done = i <= currentIdx;
        const active = i === currentIdx;
        const style = ESTADO_ENVIO_STYLE[estado];

        return (
          <div key={estado} className="flex flex-1 flex-col items-center gap-2">
            <div
              className={cn(
                "flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                done
                  ? cn(style.bg, style.text, "border-transparent")
                  : "border-border bg-muted text-muted-foreground",
                active && "ring-2 ring-primary/30 ring-offset-2",
              )}
            >
              {done && i < currentIdx ? (
                <Check className="size-4" />
              ) : (
                i + 1
              )}
            </div>
            <span
              className={cn(
                "hidden text-center text-[10px] leading-tight sm:block",
                active ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {ESTADO_ENVIO_LABELS[estado].split(" ")[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
