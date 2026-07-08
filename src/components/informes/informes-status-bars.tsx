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
    <div className="space-y-3">
      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
        {items.map((item, i) => (
          <div
            key={item.estado}
            className={cn(COLORS[i % COLORS.length], "transition-all")}
            style={{ width: `${(item.count / total) * 100}%` }}
            title={`${item.estado}: ${item.count}`}
          />
        ))}
      </div>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li
            key={item.estado}
            className="flex items-center justify-between text-sm"
          >
            <span className="flex items-center gap-2">
              <span
                className={cn("size-2.5 rounded-full", COLORS[i % COLORS.length])}
              />
              {item.estado}
            </span>
            <span className="font-semibold tabular-nums">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
