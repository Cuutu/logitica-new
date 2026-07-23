import { cn } from "@/lib/utils";

const COLORS = [
  "bg-slate-400",
  "bg-blue-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-red-500",
  "bg-violet-500",
];

export function InformesStatusBars({
  items,
}: {
  items: { estado: string; count: number }[];
}) {
  const total = items.reduce((a, i) => a + i.count, 0) || 1;

  return (
    <div className="min-w-0 w-full space-y-3">
      <div className="flex h-3 min-w-0 overflow-hidden rounded-full bg-muted">
        {items.map((item, i) => (
          <div
            key={item.estado}
            className={cn(COLORS[i % COLORS.length], "min-w-0 shrink transition-all")}
            style={{ width: `${(item.count / total) * 100}%` }}
            title={`${item.estado}: ${item.count}`}
          />
        ))}
      </div>
      <ul className="min-w-0 space-y-2">
        {items.map((item, i) => (
          <li
            key={item.estado}
            className="flex min-w-0 items-center justify-between gap-3 text-sm"
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  COLORS[i % COLORS.length],
                )}
              />
              <span className="truncate">{item.estado}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {item.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
