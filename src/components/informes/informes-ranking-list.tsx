import Link from "next/link";
import type { RankingRow } from "@/lib/informes/types";
import { cn } from "@/lib/utils";

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many;
}

function statsLine(entregados: number, fallidos: number) {
  const e = `${entregados} ${plural(entregados, "entregado", "entregados")}`;
  const f = `${fallidos} ${plural(fallidos, "fallido", "fallidos")}`;
  return `${e} · ${f}`;
}

function RateBar({ tasa }: { tasa: number }) {
  return (
    <div
      className="h-1 w-full overflow-hidden rounded-full bg-emerald-950/80"
      aria-hidden
    >
      <div
        className={cn(
          "h-full rounded-full",
          tasa >= 80 ? "bg-primary" : tasa >= 50 ? "bg-primary/55" : "bg-red-400/45",
        )}
        style={{ width: `${Math.min(100, Math.max(0, tasa))}%` }}
      />
    </div>
  );
}

function RankingRowItem({
  row,
  index,
  linkPrefix,
}: {
  row: RankingRow;
  index: number;
  linkPrefix?: string;
}) {
  const body = (
    <>
      <div className="flex items-start gap-2.5">
        <span className="w-5 shrink-0 pt-0.5 text-sm tabular-nums text-muted-foreground">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span
              className="min-w-0 flex-1 truncate font-semibold text-foreground"
              title={row.nombre}
            >
              {row.nombre}
            </span>
            <span className="shrink-0 tabular-nums text-sm font-semibold text-foreground">
              {row.tasa}%
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {statsLine(row.entregados, row.fallidos)}
          </p>
          <div className="mt-2">
            <RateBar tasa={row.tasa} />
          </div>
        </div>
      </div>
    </>
  );

  const className = cn(
    "block rounded-xl px-1 py-3 transition-colors",
    "border-b border-border/30 last:border-b-0",
    linkPrefix &&
      "cursor-pointer hover:bg-muted/25 active:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
  );

  if (linkPrefix) {
    return (
      <Link
        href={`${linkPrefix}/${row.id}`}
        className={className}
        aria-label={`${index + 1}. ${row.nombre}, ${row.tasa}%, ${statsLine(row.entregados, row.fallidos)}`}
      >
        {body}
      </Link>
    );
  }

  return (
    <div
      className={className}
      aria-label={`${index + 1}. ${row.nombre}, ${row.tasa}%, ${statsLine(row.entregados, row.fallidos)}`}
    >
      {body}
    </div>
  );
}

/** Ranking en lista — solo mobile (< md). */
export function InformesRankingList({
  rows,
  linkPrefix,
  emptyLabel,
}: {
  rows: RankingRow[];
  linkPrefix?: string;
  emptyLabel: string;
}) {
  if (!rows.length) {
    return (
      <div className="flex min-h-[140px] flex-col items-center justify-center px-2 py-8 text-center">
        <p className="text-sm font-medium text-foreground/90">{emptyLabel}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Los rankings aparecen cuando hay entregas o fallos en el período.
        </p>
      </div>
    );
  }

  return (
    <ul className="m-0 list-none p-0">
      {rows.map((row, index) => (
        <li key={row.id}>
          <RankingRowItem row={row} index={index} linkPrefix={linkPrefix} />
        </li>
      ))}
    </ul>
  );
}
