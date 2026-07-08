import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { envioWhereLogistica } from "@/lib/tenant";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { MapaEnvios } from "@/components/mapas/mapa-envios";
import { EditarEnvioSheet } from "@/components/envios/editar-envio-sheet";
import { CancelarEnvioButton } from "@/components/envios/cancelar-envio-button";
import { EnvioTimeline } from "@/components/envios/envio-timeline";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MapPoint } from "@/lib/map-utils";
import { ReprogramarFallidoButton } from "@/components/envios/reprogramar-fallido-button";
import { EtiquetasFormatMenu } from "@/components/etiquetas/etiquetas-format-menu";
import { ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { ensureEnviosCoords } from "@/lib/ensure-coords";
import { SyncTiendanubeEntregaButton } from "@/components/integraciones/sync-tiendanube-entrega-button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EnvioDetailPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  const envio = await prisma.envio.findFirst({
    where: { id, ...envioWhereLogistica(logisticaId) },
    include: {
      cliente: true,
      eventos: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!envio) notFound();

  const [envioConCoords] = await ensureEnviosCoords([
    {
      id: envio.id,
      direccion: envio.direccion,
      lat: envio.lat,
      lng: envio.lng,
    },
  ]);

  const mapPoints: MapPoint[] =
    envioConCoords.lat != null && envioConCoords.lng != null
      ? [
          {
            id: envio.id,
            lat: envioConCoords.lat,
            lng: envioConCoords.lng,
            label: envio.destinatario,
            estado: envio.estado,
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <Link
          href="/admin/envios"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          ← Volver
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold">{envio.destinatario}</h1>
          <p className="font-mono text-sm text-muted-foreground">
            {envio.codigo}
          </p>
        </div>
        <EstadoBadge estado={envio.estado} />
        {envio.origen !== "MANUAL" && (
          <Badge variant="outline">{ENVIO_ORIGEN_LABELS[envio.origen]}</Badge>
        )}
        {envio.estado === "FALLIDO" && (
          <ReprogramarFallidoButton envioId={envio.id} />
        )}
        <EditarEnvioSheet envio={envio} />
        <EtiquetasFormatMenu envioId={envio.id} label="Etiqueta" />
        {envio.origen === "TIENDANUBE" && envio.estado === "ENTREGADO" && (
          <AdminWriteOnly>
            <SyncTiendanubeEntregaButton envioId={envio.id} />
          </AdminWriteOnly>
        )}
        <CancelarEnvioButton envioId={envio.id} estado={envio.estado} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="surface-card space-y-4 p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Datos
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Cliente</dt>
              <dd className="font-medium">{envio.cliente.nombre}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Dirección</dt>
              <dd className="font-medium">{envio.direccion}</dd>
            </div>
            {envio.externalId && (
              <div>
                <dt className="text-muted-foreground">Pedido externo</dt>
                <dd className="font-mono text-xs">#{envio.externalId}</dd>
              </div>
            )}
            {envio.telefono && (
              <div>
                <dt className="text-muted-foreground">Teléfono</dt>
                <dd>{envio.telefono}</dd>
              </div>
            )}
            {envio.email && (
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd>{envio.email}</dd>
              </div>
            )}
            {envioConCoords.lat && envioConCoords.lng && (
              <div>
                <dt className="text-muted-foreground">Coordenadas</dt>
                <dd className="font-mono text-xs">
                  {envioConCoords.lat.toFixed(5)}, {envioConCoords.lng.toFixed(5)}
                </dd>
              </div>
            )}
            {envio.notasEntrega && (
              <div>
                <dt className="text-muted-foreground">Notas</dt>
                <dd className="rounded-lg bg-muted/50 p-2">{envio.notasEntrega}</dd>
              </div>
            )}
          </dl>
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Tracking:{" "}
            <Link
              href={`/seguimiento/${envio.codigo}`}
              className="font-medium text-primary hover:underline"
              target="_blank"
            >
              /seguimiento/{envio.codigo}
            </Link>
          </p>
        </div>

        <div className="surface-card overflow-hidden lg:col-span-3">
          <MapaEnvios points={mapPoints} height="280px" showLegend={false} />
        </div>
      </div>

      <div className="surface-card p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Historial
        </h2>
        <EnvioTimeline eventos={envio.eventos} />
      </div>
    </div>
  );
}
