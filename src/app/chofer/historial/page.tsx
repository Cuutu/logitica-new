import Link from "next/link";
import { requireChofer } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getHistorialChofer } from "@/lib/chofer-historial";
import { formatMoney } from "@/lib/liquidaciones/calc";import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default async function ChoferHistorialPage() {
  const session = await requireChofer();
  const choferId = session.user.choferId!;
  const [{ rutas, stats }, liquidaciones] = await Promise.all([
    getHistorialChofer(choferId),
    prisma.liquidacion.findMany({
      where: {
        choferId,
        estado: { in: ["CERRADA", "PAGADA"] },
      },
      orderBy: { periodoHasta: "desc" },
      take: 12,
    }),
  ]);
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/80 to-background">
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link
          href="/chofer"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-4")}
        >
          ← Mi ruta
        </Link>

        <h1 className="text-xl font-bold">Mi historial</h1>
        <p className="text-sm text-muted-foreground">Últimas 30 rutas</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="surface-card p-3 text-center">
            <p className="text-xs text-muted-foreground">Rutas</p>
            <p className="text-xl font-bold">{stats.totalRutas}</p>
          </div>
          <div className="surface-card p-3 text-center">
            <p className="text-xs text-muted-foreground">Entregas</p>
            <p className="text-xl font-bold text-green-600">{stats.totalEntregas}</p>
          </div>
          <div className="surface-card p-3 text-center">
            <p className="text-xs text-muted-foreground">Éxito</p>
            <p className="text-xl font-bold">{stats.tasa}%</p>
          </div>
        </div>

        {liquidaciones.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Mis liquidaciones
            </h2>
            <ul className="space-y-2">
              {liquidaciones.map((l) => (
                <li key={l.id} className="surface-card flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium tabular-nums">
                      {formatMoney(Number(l.total))}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {l.entregas} entregas · {l.rutas} rutas
                    </p>
                  </div>
                  <span
                    className={
                      l.estado === "PAGADA"
                        ? "text-xs font-medium text-green-700"
                        : "text-xs font-medium text-amber-700"
                    }
                  >
                    {l.estado === "PAGADA" ? "Pagada" : "Pendiente pago"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ul className="mt-6 space-y-3">          {rutas.map((ruta) => {
            const ok = ruta.envios.filter((e) => e.estado === "ENTREGADO").length;
            const fail = ruta.envios.filter((e) => e.estado === "FALLIDO").length;
            return (
              <li key={ruta.id} className="surface-card p-4">
                <p className="font-medium">
                  {new Intl.DateTimeFormat("es-AR", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  }).format(ruta.fecha)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {ok}/{ruta.envios.length} entregados
                  {fail > 0 && ` · ${fail} fallidos`}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
