import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function EstadoBadge({
  estado,
  className,
  showDot = true,
  label,
}: {
  estado: EstadoEnvio;
  className?: string;
  showDot?: boolean;
  /** Reemplaza el texto por defecto (ej. nombre del chofer si ASIGNADO). */
  label?: string;
}) {
  const style = ESTADO_ENVIO_STYLE[estado];
  const text = label?.trim() || ESTADO_ENVIO_LABELS[estado];

  return (
    <span
      className={cn(
        "inline-flex max-w-[10rem] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        style.bg,
        style.text,
        className,
      )}
    >
      {showDot && (
        <span className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
      )}
      <span className="truncate">{text}</span>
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
