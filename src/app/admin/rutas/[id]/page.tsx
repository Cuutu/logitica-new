import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { FinalizarRutaButton } from "@/components/rutas/finalizar-ruta-button";
import { ResolverRutaAtrasadaButton } from "@/components/rutas/resolver-ruta-atrasada-button";
import { EditarRutaDialog } from "@/components/rutas/editar-ruta-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { DuplicarRutaButton } from "@/components/rutas/duplicar-ruta-button";
import { EtiquetasFormatMenu } from "@/components/etiquetas/etiquetas-format-menu";
import { OptimizarRutaButton } from "@/components/rutas/optimizar-ruta-button";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import {
  choferWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import { fetchRoadRouteForStops } from "@/lib/routing/route-road";
import { formatRouteDistance } from "@/lib/route-optimize";
import { formatRoadDuration } from "@/lib/routing/osrm";
import { DEFAULT_MAP_CENTER } from "@/lib/constants";
import type { MapPoint } from "@/lib/map-utils";

type PageProps = { params: Promise<{ id: string }> };

export default async function RutaDetailPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  const ruta = await prisma.ruta.findFirst({
    where: { id, ...rutaWhereLogistica(logisticaId) },
    include: {
      chofer: { include: { user: true } },
      envios: {
        orderBy: { orden: "asc" },
        include: { cliente: { select: { nombre: true } } },
      },
    },
  });

  if (!ruta) notFound();

  const [enviosPendientes, choferes, rutasAtrasadas] = await Promise.all([
    prisma.envio.findMany({
      where: { estado: "PENDIENTE", rutaId: null, ...envioWhereLogistica(logisticaId) },
      include: { cliente: { select: { nombre: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.chofer.findMany({
      where: { activo: true, ...choferWhereLogistica(logisticaId) },
      include: { user: { select: { nombre: true } } },
    }),
    getRutasAtrasadas(logisticaId, 50),
  ]);

  const atrasada = rutasAtrasadas.find((r) => r.id === id);

  const enviosConCoords = await ensureEnviosCoords(ruta.envios);

  const points: MapPoint[] = enviosConCoords
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({
      id: e.id,
      lat: e.lat!,
      lng: e.lng!,
      label: e.destinatario,
      sublabel: e.direccion,
      estado: e.estado,
      orden: e.orden ?? undefined,
    }));

  const entregados = ruta.envios.filter((e) => e.estado === "ENTREGADO").length;
  const fallidos = ruta.envios.filter((e) => e.estado === "FALLIDO").length;
  const pendientes = ruta.envios.length - entregados - fallidos;
  const progress = ruta.envios.length
    ? Math.round(((entregados + fallidos) / ruta.envios.length) * 100)
    : 0;

  const fechaLabel = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(ruta.fecha);

  const fechaInput = ruta.fecha.toISOString().slice(0, 10);

  const orderedIds = ruta.envios.map((e) => e.id);
  const stops = enviosConCoords
    .filter((e) => e.lat != null && e.lng != null)
    .map((e) => ({ id: e.id, lat: e.lat!, lng: e.lng! }));

  const roadRoute = await fetchRoadRouteForStops({
    start: DEFAULT_MAP_CENTER,
    stops,
    orderedIds,
  });

  const distanciaKm = roadRoute
    ? roadRoute.distanceM / 1000
    : null;
  const duracionLabel = roadRoute
    ? formatRoadDuration(roadRoute.durationS)
    : null;
  const routeGeometry = roadRoute?.geometry;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/rutas"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          ← Volver
        </Link>
      </div>

      <PageHeader
        title={ruta.chofer.user.nombre}
        description={fechaLabel}
      >
        <Badge variant={ruta.estado === "EN_CURSO" ? "default" : "secondary"}>
          {ruta.estado === "EN_CURSO" ? "En curso" : "Finalizada"}
        </Badge>
        {atrasada && (
          <ResolverRutaAtrasadaButton
            rutaId={ruta.id}
            paradasPendientes={atrasada.paradasPendientes}
          />
        )}
        {ruta.estado === "EN_CURSO" && (
          <>
            <EditarRutaDialog
              rutaId={ruta.id}
              choferId={ruta.choferId}
              fecha={fechaInput}
              enviosActuales={ruta.envios}
              enviosPendientes={enviosPendientes}
              choferes={choferes}
            />
            <FinalizarRutaButton rutaId={ruta.id} />
            <OptimizarRutaButton
              rutaId={ruta.id}
              disabled={ruta.envios.length < 2}
            />
          </>
        )}
        <DuplicarRutaButton rutaId={ruta.id} />
        {ruta.envios.length > 0 && (
          <EtiquetasFormatMenu
            rutaId={ruta.id}
            label={`Etiquetas (${ruta.envios.length})`}
          />
        )}
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Paradas</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{ruta.envios.length}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-primary">Por calles</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
            {distanciaKm != null ? formatRouteDistance(distanciaKm) : "—"}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {duracionLabel ?? "OSRM · OpenStreetMap"}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-green-600">Entregados</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-green-600">{entregados}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-red-600">Fallidos</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-600">{fallidos}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Pendientes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{pendientes}</p>
        </div>
      </div>

      <div className="surface-card p-4">
        <div className="mb-2 flex justify-between text-sm">
          <span className="text-muted-foreground">Progreso de ruta</span>
          <span className="font-semibold tabular-nums">{progress}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <MapaEnvios
          points={points}
          height="360px"
          showRoutePath={!routeGeometry?.length}
          routeGeometry={routeGeometry}
        />
      </div>

      <ol className="space-y-3">
        {ruta.envios.map((envio) => (
          <li key={envio.id} className="surface-card flex items-start gap-3 p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {envio.orden}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/envios/${envio.id}`}
                  className="font-medium hover:underline"
                >
                  {envio.destinatario}
                </Link>
                <EstadoBadge estado={envio.estado} />
              </div>
              <p className="text-sm text-muted-foreground">{envio.direccion}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
