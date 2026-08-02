import { ESTADO_ENVIO_LABELS, ESTADO_ENVIO_STYLE } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { formatDateTimeAr } from "@/lib/timezone-ar";

type Evento = {
  id: string;
  estado: EstadoEnvio;
  nota: string | null;
  createdAt: Date;
};

export function EnvioTimeline({ eventos }: { eventos: Evento[] }) {
  if (eventos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Sin eventos registrados.</p>
    );
  }

  return (
    <ol className="relative space-y-0">
      {eventos.map((ev, i) => {
        const style = ESTADO_ENVIO_STYLE[ev.estado];
        const last = i === eventos.length - 1;

        return (
          <li key={ev.id} className="relative flex gap-4 pb-6">
            {!last && (
              <span
                className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-border"
                aria-hidden
              />
            )}
            <span
              className={cn(
                "relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ring-4 ring-card",
                style.dot,
              )}
            />
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-medium">{ESTADO_ENVIO_LABELS[ev.estado]}</p>
              <p className="text-xs text-muted-foreground">
                {formatDateTimeAr(ev.createdAt, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
              {ev.nota && (
                <p className="mt-1 rounded-md bg-muted/60 px-2 py-1 text-xs text-muted-foreground">
                  {ev.nota}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
