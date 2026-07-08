import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function EstadoBadge({
  estado,
  className,
  showDot = true,
}: {
  estado: EstadoEnvio;
  className?: string;
  showDot?: boolean;
}) {
  const style = ESTADO_ENVIO_STYLE[estado];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        style.bg,
        style.text,
        className,
      )}
    >
      {showDot && (
        <span className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
      )}
      {ESTADO_ENVIO_LABELS[estado]}
    </span>
  );
}

export function EstadoDot({
  estado,
  className,
}: {
  estado: EstadoEnvio;
  className?: string;
}) {
  const style = ESTADO_ENVIO_STYLE[estado];
  return (
    <span
      className={cn("size-2 shrink-0 rounded-full", style.dot, className)}
    />
  );
}
