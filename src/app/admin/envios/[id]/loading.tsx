function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-muted/70 ${className}`}
      aria-hidden
    />
  );
}

export default function EnvioDetailLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">Cargando envío…</span>
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-7 w-24" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72 lg:col-span-3" />
      </div>
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
