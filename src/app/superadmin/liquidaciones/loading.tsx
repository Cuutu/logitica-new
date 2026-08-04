export default function LiquidacionesLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando liquidaciones">
      <div className="flex justify-between gap-3">
        <div className="space-y-2">
          <div className="h-8 w-48 animate-pulse rounded-md bg-white/10" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-white/5" />
        </div>
        <div className="h-11 w-40 animate-pulse rounded-lg bg-white/10" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-white/5" />
        ))}
      </div>
      <div className="space-y-2 rounded-xl border border-white/10 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
        ))}
      </div>
    </div>
  );
}
