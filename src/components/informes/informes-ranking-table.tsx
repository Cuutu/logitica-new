import Link from "next/link";
import type { RankingRow } from "@/lib/informes/types";
import { cn } from "@/lib/utils";
import { InformesRankingList } from "@/components/informes/informes-ranking-list";

function RankingEmpty({ emptyLabel }: { emptyLabel: string }) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center px-2 py-8 text-center">
      <p className="text-sm font-medium text-foreground/90">{emptyLabel}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Los rankings aparecen cuando hay entregas o fallos en el período.
      </p>
    </div>
  );
}

/** Tabla desktop (≥ md). No cambiar sin revisar desktop Informes. */
function InformesRankingTableDesktop({
  rows,
  linkPrefix,
}: {
  rows: RankingRow[];
  linkPrefix?: string;
}) {
  return (
    <div className="w-full min-w-0">
      <table className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-9" />
          <col />
          <col className="w-[4.75rem]" />
          <col className="w-[4.25rem]" />
          <col className="w-[6.5rem]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border/50 text-left text-muted-foreground">
            <th className="pb-2 pr-1 text-center text-xs font-medium">#</th>
            <th className="pb-2 pr-2 text-xs font-medium">Nombre</th>
            <th className="pb-2 pr-2 text-right text-xs font-medium">
              Entregados
            </th>
            <th className="pb-2 pr-2 text-right text-xs font-medium">
              Fallidos
            </th>
            <th className="pb-2 text-right text-xs font-medium">Tasa</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id}
              className="border-b border-border/30 last:border-b-0 transition-colors hover:bg-muted/20"
            >
              <td className="py-2.5 pr-1 text-center tabular-nums text-muted-foreground">
                {index + 1}
              </td>
              <td className="truncate py-2.5 pr-2 font-semibold text-foreground">
                {linkPrefix ? (
                  <Link
                    href={`${linkPrefix}/${row.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {row.nombre}
                  </Link>
                ) : (
                  row.nombre
                )}
              </td>
              <td className="py-2.5 pr-2 text-right tabular-nums text-primary">
                {row.entregados}
              </td>
              <td className="py-2.5 pr-2 text-right tabular-nums text-red-300/75">
                {row.fallidos}
              </td>
              <td className="py-2.5">
                <div className="flex items-center justify-end gap-2">
                  <span className="w-9 shrink-0 text-right tabular-nums text-sm font-medium">
                    {row.tasa}%
                  </span>
                  <div
                    className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-muted/60"
                    aria-hidden
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        row.tasa >= 80
                          ? "bg-primary"
                          : row.tasa >= 50
                            ? "bg-primary/55"
                            : "bg-red-400/45",
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(0, row.tasa))}%`,
                      }}
                    />
                  </div>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Ranking responsive: lista en &lt;md, tabla en ≥md.
 * Solo un formato visible (`display:none` saca el otro del árbol a11y).
 */
export function InformesRankingTable({
  rows,
  linkPrefix,
  emptyLabel,
}: {
  rows: RankingRow[];
  linkPrefix?: string;
  emptyLabel: string;
}) {
  if (!rows.length) {
    return <RankingEmpty emptyLabel={emptyLabel} />;
  }

  return (
    <>
      <div className="md:hidden">
        <InformesRankingList
          rows={rows}
          linkPrefix={linkPrefix}
          emptyLabel={emptyLabel}
        />
      </div>
      <div className="hidden md:block">
        <InformesRankingTableDesktop rows={rows} linkPrefix={linkPrefix} />
      </div>
    </>
  );
}
