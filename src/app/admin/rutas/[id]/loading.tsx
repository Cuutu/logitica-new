function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-muted/70 ${className}`}
      aria-hidden
    />
  );
}

export default function RutaDetailLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">Cargando ruta…</span>
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <Skeleton className="h-16 w-full" />
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    </div>
  );
}
