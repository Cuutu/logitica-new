import type { DailyPoint } from "@/lib/informes/types";

export function InformesDailyChart({ data }: { data: DailyPoint[] }) {
  const max = Math.max(
    1,
    ...data.map((d) => Math.max(d.entregados, d.fallidos, d.creados)),
  );

  return (
    <div className="min-w-0 w-full space-y-3">
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-emerald-500" />
          Entregados
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-red-400" />
          Fallidos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-slate-300" />
          Creados
        </span>
      </div>

      <div
        className="flex min-w-0 w-full items-end gap-1 overflow-x-auto overscroll-x-contain pb-1"
        style={{ minHeight: 180 }}
        role="img"
        aria-label="Gráfico de entregas por día"
      >
        {data.map((d) => {
          const hE = Math.round((d.entregados / max) * 140);
          const hF = Math.round((d.fallidos / max) * 140);
          const hC = Math.round((d.creados / max) * 140);
          const showLabel =
            data.length <= 14 || data.indexOf(d) % Math.ceil(data.length / 10) === 0;

          return (
            <div
              key={d.date}
              className="flex w-[22px] shrink-0 flex-col items-center gap-1 sm:w-auto sm:min-w-[22px] sm:flex-1"
              title={`${d.label}: ${d.entregados} entregados, ${d.fallidos} fallidos, ${d.creados} creados`}
            >
              <div className="flex h-[140px] items-end gap-0.5">
                <div
                  className="w-2 rounded-t bg-emerald-500/90 transition-all"
                  style={{ height: Math.max(hE, d.entregados ? 4 : 0) }}
                />
                <div
                  className="w-2 rounded-t bg-red-400/90 transition-all"
                  style={{ height: Math.max(hF, d.fallidos ? 4 : 0) }}
                />
                <div
                  className="w-2 rounded-t bg-slate-300 transition-all"
                  style={{ height: Math.max(hC, d.creados ? 4 : 0) }}
                />
              </div>
              {showLabel && (
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  {d.label.replace(".", "")}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
