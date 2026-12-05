import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { envioWhereLogistica } from "@/lib/tenant";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioDetailMap } from "@/components/envios/envio-detail-map";
import { EditarEnvioSheet } from "@/components/envios/editar-envio-sheet";
import { CancelarEnvioButton } from "@/components/envios/cancelar-envio-button";
import { EnvioTimeline } from "@/components/envios/envio-timeline";
import { EnvioCodigoSharePanel } from "@/components/cliente/envio-codigo-actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ReprogramarFallidoButton } from "@/components/envios/reprogramar-fallido-button";
import { ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { SyncTiendanubeEntregaButton } from "@/components/integraciones/sync-tiendanube-entrega-button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { EnvioParticularComercial } from "@/components/envios/envio-particular-comercial";
import { CLIENTE_SYSTEM_KEY_PARTICULARES } from "@/lib/particulares/domain";
import { ENVIOS_BASE_PATH, sanitizeVolverQuery } from "@/app/admin/envios/filtros";
import { getDepositoLogistica } from "@/lib/logistica-deposito";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ volver?: string | string[] }>;
};

export default async function EnvioDetailPage({
  params,
  searchParams,
}: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;
  // "← Volver" al listado con los mismos filtros/página (whitelist de claves).
  const volverQuery = sanitizeVolverQuery((await searchParams).volver);
  const volverHref = volverQuery
    ? `${ENVIOS_BASE_PATH}?${volverQuery}`
    : ENVIOS_BASE_PATH;

  const [envio, zonas, mlEffects, deposito] = await Promise.all([
    prisma.envio.findFirst({
      where: { id, ...envioWhereLogistica(logisticaId) },
      select: {
        id: true,
        codigo: true,
        destinatario: true,
        telefono: true,
        email: true,
        direccion: true,
        lat: true,
        lng: true,
        notasEntrega: true,
        ventanaDesde: true,
        ventanaHasta: true,
        zonaId: true,
        zonaManual: true,
        zona: { select: { id: true, nombre: true } },
        estado: true,
        origen: true,
        tipoOrigen: true,
        precioServicio: true,
        pagador: true,
        medioPagoPrevisto: true,
        estadoCobro: true,
        remitenteNombre: true,
        remitenteTelefono: true,
        cobradoImporte: true,
        medioPagoReal: true,
        requiereRendicion: true,
        entregadoSinCobrarMotivo: true,
        externalId: true,
        externalFulfillmentId: true,
        externalOrderNumber: true,
        mlShipmentId: true,
        mlLastStatus: true,
        mlLastSubstatus: true,
        alertaOperativa: true,
        alertaOperativaAt: true,
        cliente: { select: { id: true, nombre: true, systemKey: true } },
        eventos: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            estado: true,
            createdAt: true,
            nota: true,
          },
        },
      },
    }),
    prisma.zona.findMany({
      where: { logisticaId, activo: true },
      orderBy: { orden: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.mercadolibreWebhookEffect.findMany({
      where: { envioId: id },
      orderBy: { appliedAt: "asc" },
      select: {
        id: true,
        targetEstado: true,
        mlStatus: true,
        mlSubstatus: true,
        appliedAt: true,
        effectKey: true,
      },
    }),
    getDepositoLogistica(logisticaId),
  ]);

  if (!envio) notFound();

  const numero = formatNumeroEnvio(envio.codigo);
  const trackingUrl = buildTrackingUrl(envio.codigo);
  const isParticular =
    envio.tipoOrigen === "PARTICULAR" ||
    envio.cliente.systemKey === CLIENTE_SYSTEM_KEY_PARTICULARES;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Link
          href={volverHref}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          prefetch={false}
        >
          ← Volver
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {envio.destinatario}
              </h1>
              <EstadoBadge estado={envio.estado} />
              {isParticular ? (
                <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  Particular
                </span>
              ) : null}
            </div>
            <p className="font-mono text-sm font-semibold text-primary">
              Nº {numero}
            </p>
            {envio.origen !== "MANUAL" ? (
              <p className="text-xs text-muted-foreground">
                Origen: {ENVIO_ORIGEN_LABELS[envio.origen]}
                {envio.externalId ? ` · #${envio.externalId}` : ""}
                {envio.externalFulfillmentId
                  ? ` · FO ${envio.externalFulfillmentId}`
                  : ""}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {envio.estado === "FALLIDO" && (
              <ReprogramarFallidoButton envioId={envio.id} />
            )}
            <EditarEnvioSheet envio={envio} zonas={zonas} />
            {envio.origen === "TIENDANUBE" && envio.estado === "ENTREGADO" && (
              <AdminWriteOnly>
                <SyncTiendanubeEntregaButton envioId={envio.id} />
              </AdminWriteOnly>
            )}
            <CancelarEnvioButton envioId={envio.id} estado={envio.estado} />
          </div>
        </div>

        {envio.alertaOperativa ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            <p className="font-semibold">Alerta operativa</p>
            <p className="mt-0.5">{envio.alertaOperativa}</p>
          </div>
        ) : null}
      </div>

      {isParticular ? (
        <EnvioParticularComercial
          envio={{
            id: envio.id,
            tipoOrigen: envio.tipoOrigen,
            precioServicio:
              envio.precioServicio != null ? Number(envio.precioServicio) : null,
            pagador: envio.pagador,
            medioPagoPrevisto: envio.medioPagoPrevisto,
            estadoCobro: envio.estadoCobro,
            remitenteNombre: envio.remitenteNombre,
            remitenteTelefono: envio.remitenteTelefono,
            cobradoImporte:
              envio.cobradoImporte != null ? Number(envio.cobradoImporte) : null,
            medioPagoReal: envio.medioPagoReal,
            entregadoSinCobrarMotivo: envio.entregadoSinCobrarMotivo,
          }}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card space-y-4 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Datos
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Cliente</dt>
              <dd className="font-medium">
                {isParticular ? "Particular" : envio.cliente.nombre}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Dirección</dt>
              <dd className="font-medium">{envio.direccion}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cordón</dt>
              <dd className="font-medium">
                {envio.zona?.nombre ?? "Sin zona"}
                {envio.zonaManual ? (
                  <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">
                    (manual)
                  </span>
                ) : envio.zona ? (
                  <span className="ml-2 text-xs text-muted-foreground">(auto)</span>
                ) : null}
              </dd>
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
            {envio.notasEntrega && (
              <div>
                <dt className="text-muted-foreground">Notas</dt>
                <dd className="rounded-lg bg-muted/50 p-2">{envio.notasEntrega}</dd>
              </div>
            )}
          </dl>

          <EnvioDetailMap
            envioId={envio.id}
            lat={envio.lat}
            lng={envio.lng}
            label={envio.destinatario}
            estado={envio.estado}
            direccion={envio.direccion}
            centro={{ lat: deposito.lat, lng: deposito.lng }}
            height="280px"
          />
        </div>

        <div className="space-y-4">
          <EnvioCodigoSharePanel
            codigo={envio.codigo}
            trackingUrl={trackingUrl}
          />

          <div className="surface-card p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Historial
            </h2>
            <EnvioTimeline eventos={envio.eventos} />
          </div>

          {envio.origen === "MERCADOLIBRE" ? (
            <div className="surface-card p-5">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Sync Mercado Libre
              </h2>
              <dl className="grid gap-2 text-sm">
                {envio.mlShipmentId ? (
                  <div>
                    <dt className="text-muted-foreground">Shipment ML</dt>
                    <dd className="font-mono text-xs">{envio.mlShipmentId}</dd>
                  </div>
                ) : null}
                {envio.mlLastStatus ? (
                  <div>
                    <dt className="text-muted-foreground">Último status ML</dt>
                    <dd className="font-mono text-xs">
                      {envio.mlLastStatus}
                      {envio.mlLastSubstatus
                        ? ` · substatus=${envio.mlLastSubstatus}`
                        : ""}
                    </dd>
                  </div>
                ) : null}
              </dl>
              {mlEffects.length > 0 ? (
                <ol className="mt-4 space-y-2 border-t border-border pt-4">
                  {mlEffects.map((fx) => (
                    <li
                      key={fx.id}
                      className="rounded-md bg-muted/50 px-3 py-2 text-xs"
                    >
                      <p className="font-medium">{fx.targetEstado}</p>
                      <p className="text-muted-foreground">
                        {fx.mlStatus
                          ? `status=${fx.mlStatus}`
                          : "sin status"}
                        {fx.mlSubstatus ? ` · substatus=${fx.mlSubstatus}` : ""}
                      </p>
                      <p className="text-muted-foreground">
                        {new Intl.DateTimeFormat("es-AR", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        }).format(fx.appliedAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  Sin efectos de webhook aplicados todavía.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
