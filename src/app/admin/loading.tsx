function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-muted/70 ${className}`}
      aria-hidden
    />
  );
}

/** Feedback inmediato al cambiar de sección en /admin. */
export default function AdminLoading() {
  return (
    <div className="space-y-6 lg:space-y-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando…</span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64 w-full" />
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-72 xl:col-span-7" />
        <Skeleton className="h-72 xl:col-span-5" />
      </div>
    </div>
  );
}
