import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { FinalizarRutaButton } from "@/components/rutas/finalizar-ruta-button";
import { ResolverRutaAtrasadaButton } from "@/components/rutas/resolver-ruta-atrasada-button";
import { EditarRutaDialog } from "@/components/rutas/editar-ruta-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { DuplicarRutaButton } from "@/components/rutas/duplicar-ruta-button";
import { OptimizarRutaButton } from "@/components/rutas/optimizar-ruta-button";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import {
  choferWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import { dateKeyAr, formatDateAr } from "@/lib/timezone-ar";
import type { MapPoint } from "@/lib/map-utils";
import { RutaDetailMapPanel } from "@/components/rutas/ruta-detail-map-panel";
import {
  ESTADO_RUTA_PILL_CLASS,
  accionesRuta,
  estadoRutaLabel,
  estadoRutaReal,
} from "@/lib/asignacion/estado-ruta";
import {
  diaPlanDeFecha,
  hrefConDia,
  sinRutasFuturas,
} from "@/lib/asignacion/dia-plan";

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
      where: {
        estado: "PENDIENTE",
        rutaId: null,
        ...envioWhereLogistica(logisticaId),
      },
      include: { cliente: { select: { nombre: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.chofer.findMany({
      where: { activo: true, ...choferWhereLogistica(logisticaId) },
      include: { user: { select: { nombre: true, rol: true } } },
    }),
    getRutasAtrasadas(logisticaId, 50),
  ]);

  // Una ruta de mañana nunca está "atrasada".
  const atrasada = sinRutasFuturas(rutasAtrasadas).find((r) => r.id === id);
  // Volver a la vista del mismo día (Rutas → Mañana si la ruta es de mañana).
  const volverHref = hrefConDia(
    "/admin/rutas",
    diaPlanDeFecha(ruta.fecha) === "manana" ? "manana" : "hoy",
  );

  // Solo coords ya guardadas — sin geocode/OSRM en el critical path.
  const initialPoints: MapPoint[] = ruta.envios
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

  const fechaLabel = formatDateAr(ruta.fecha, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: undefined,
  });

  const fechaInput = dateKeyAr(ruta.fecha);
  const estado = estadoRutaReal(ruta);
  const acciones = accionesRuta(estado);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={volverHref}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          ← Volver
        </Link>
      </div>

      <PageHeader title={ruta.chofer.user.nombre} description={fechaLabel}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className={cn(
              "h-8 border-transparent px-2.5",
              ESTADO_RUTA_PILL_CLASS[estado],
            )}
          >
            {estadoRutaLabel(estado)}
          </Badge>
          {atrasada && (
            <ResolverRutaAtrasadaButton
              rutaId={ruta.id}
              paradasPendientes={atrasada.paradasPendientes}
            />
          )}
          {acciones.editar && (
            <EditarRutaDialog
              rutaId={ruta.id}
              choferId={ruta.choferId}
              fecha={fechaInput}
              enviosActuales={ruta.envios}
              enviosPendientes={enviosPendientes}
              choferes={choferes}
            />
          )}
          {acciones.finalizar && <FinalizarRutaButton rutaId={ruta.id} />}
          {acciones.optimizar && (
            <OptimizarRutaButton
              rutaId={ruta.id}
              disabled={ruta.envios.length < 2}
            />
          )}
          <DuplicarRutaButton rutaId={ruta.id} />
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Paradas
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {ruta.envios.length}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-green-600">
            Entregados
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-green-600">
            {entregados}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-red-600">Fallidos</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-600">
            {fallidos}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Pendientes
          </p>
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

      <RutaDetailMapPanel rutaId={ruta.id} initialPoints={initialPoints} />

      <ol className="space-y-3">
        {ruta.envios.map((envio) => (
          <li
            key={envio.id}
            className="surface-card flex items-start gap-3 p-4"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {envio.orden}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/envios/${envio.id}`}
                  className="font-medium hover:underline"
                  prefetch={false}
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
