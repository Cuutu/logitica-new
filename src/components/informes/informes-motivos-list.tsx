import type { MotivoRow } from "@/lib/informes/types";

export function InformesMotivosList({ items }: { items: MotivoRow[] }) {
  if (!items.length) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Sin fallos en el período
      </p>
    );
  }

  const max = Math.max(...items.map((i) => i.count));

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.motivo}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate">{item.motivo}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {item.count}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-red-400/80"
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
