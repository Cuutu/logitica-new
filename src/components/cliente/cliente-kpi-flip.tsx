"use client";

import { useState } from "react";
import Link from "next/link";
import { History, CalendarDays } from "lucide-react";
import { ESTADO_ENVIO_STYLE } from "@/lib/constants";
import {
  CLIENTE_VISTA_INFO,
  clienteVistaHref,
  type ClienteVista,
} from "@/lib/cliente-envios-filtros";
import { cn } from "@/lib/utils";

export function ClienteKpiFlip({
  hoy,
  fecha,
  entregadosTotal,
  basePath = "/cliente/envios",
}: {
  /** Una tarjeta por vista, en orden. */
  hoy: { vista: ClienteVista; count: number }[];
  /** Día de las tarjetas (YYYY-MM-DD, AR). */
  fecha: string;
  entregadosTotal: number;
  basePath?: string;
}) {
  const [face, setFace] = useState<"hoy" | "historico">("hoy");
  const [flipping, setFlipping] = useState(false);
  const isHist = face === "historico";

  function toggle() {
    if (flipping) return;
    setFlipping(true);
    window.setTimeout(() => {
      setFace((f) => (f === "hoy" ? "historico" : "hoy"));
      setFlipping(false);
    }, 180);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {isHist ? "Histórico" : "Del día"}
        </p>
        <button
          type="button"
          onClick={toggle}
          disabled={flipping}
          className={cn(
            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold uppercase tracking-wide transition-colors touch-manipulation",
            isHist
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border/80 bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {isHist ? (
            <>
              <CalendarDays className="size-3.5" />
              Ver hoy
            </>
          ) : (
            <>
              <History className="size-3.5" />
              Ver histórico
            </>
          )}
        </button>
      </div>

      <div
        className={cn(
          "transition-transform duration-300 [transform-style:preserve-3d]",
          flipping && "[transform:rotateY(90deg)] scale-95 opacity-60",
        )}
      >
        {isHist ? (
          <Link
            href={`${basePath}?estado=ENTREGADO`}
            className="surface-card flex items-center justify-between gap-4 p-4 ring-2 ring-primary/30 transition-shadow hover:shadow-md sm:p-5"
          >
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                Entregados totales
              </p>
              <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight text-primary sm:text-5xl">
                {entregadosTotal}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Acumulado de todos los tiempos
              </p>
            </div>
            <span
              className={cn(
                "size-3 shrink-0 rounded-full",
                ESTADO_ENVIO_STYLE.ENTREGADO.dot,
              )}
            />
          </Link>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {hoy.map(({ vista, count }) => {
              const info = CLIENTE_VISTA_INFO[vista];
              const style = ESTADO_ENVIO_STYLE[info.color];
              return (
                <Link
                  key={vista}
                  href={clienteVistaHref(vista, fecha, basePath)}
                  title={info.hint}
                  className="surface-card group min-w-0 p-2.5 transition-all hover:shadow-md sm:p-4"
                >
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={cn(
                        "truncate text-[10px] font-medium uppercase tracking-wide sm:text-xs",
                        style.text,
                      )}
                    >
                      {info.label}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 size-1.5 shrink-0 rounded-full sm:size-2",
                        style.dot,
                      )}
                    />
                  </div>
                  <p className="mt-1.5 text-xl font-bold tabular-nums tracking-tight sm:mt-2 sm:text-3xl">
                    {count}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:text-[11px]">
                    {info.hint}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
