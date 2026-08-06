import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { clienteWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { IntegracionActions } from "@/components/integraciones/integracion-actions";
import { TnWebhookReprocessButton } from "@/components/integraciones/tn-webhook-reprocess-button";
import { TN_RESULT_LABELS } from "@/lib/tiendanube/results";
import { cn } from "@/lib/utils";
import type { IntegracionProcesoResultado } from "@/generated/prisma/client";

type PageProps = {
  params: Promise<{ id: string }>;
};

function formatDt(d: Date | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(d);
}

function resultLabel(code: IntegracionProcesoResultado | null) {
  if (!code) return "—";
  return TN_RESULT_LABELS[code] ?? code;
}

export default async function TiendanubeActividadPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  const integracion = await prisma.integracion.findFirst({
    where: {
      id,
      plataforma: "TIENDANUBE",
      cliente: clienteWhereLogistica(logisticaId),
    },
    include: {
      cliente: { select: { nombre: true } },
      _count: { select: { envios: true } },
    },
  });

  if (!integracion) notFound();

  const since7d = new Date();
  since7d.setDate(since7d.getDate() - 7);

  const [
    events,
    counts,
    outboundPending,
    requiresCorrection,
    alertas,
  ] = await Promise.all([
    prisma.integracionWebhookEvent.findMany({
      where: { integracionId: id },
      orderBy: { receivedAt: "desc" },
      take: 40,
    }),
    prisma.integracionWebhookEvent.groupBy({
      by: ["resultado"],
      where: {
        integracionId: id,
        receivedAt: { gte: since7d },
        resultado: { not: null },
      },
      _count: true,
    }),
    prisma.envio.count({
      where: {
        integracionId: id,
        tnOutboundLastResult: "error",
        tnOutboundNextRetryAt: { not: null },
      },
    }),
    prisma.integracionWebhookEvent.count({
      where: {
        integracionId: id,
        resultado: "REQUIRES_ADDRESS_CORRECTION",
        receivedAt: { gte: since7d },
      },
    }),
    prisma.envio.count({
      where: {
        integracionId: id,
        alertaOperativa: { not: null },
      },
    }),
  ]);

  const countMap = Object.fromEntries(
    counts.map((c) => [c.resultado ?? "null", c._count]),
  ) as Record<string, number>;

  const imported = (countMap.IMPORTED ?? 0) + (countMap.UPDATED ?? 0);
  const ignored =
    (countMap.IGNORED_PICKUP ?? 0) +
    (countMap.IGNORED_EXTERNAL_CARRIER ?? 0) +
    (countMap.IGNORED_NOT_PAID ?? 0) +
    (countMap.IGNORED_OTHER ?? 0) +
    (countMap.DUPLICATE_NOOP ?? 0);
  const retrying = await prisma.integracionWebhookEvent.count({
    where: { integracionId: id, estado: { in: ["RETRYING", "PENDING"] } },
  });
  const failed = await prisma.integracionWebhookEvent.count({
    where: { integracionId: id, estado: "FAILED" },
  });

  const statusLabel = !integracion.activa
    ? integracion.uninstalledAt
      ? "Desinstalada"
      : integracion.suspendedAt
        ? "Suspendida"
        : "Pausada"
    : "Conectada";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Tiendanube — ${integracion.storeName ?? integracion.storeId}`}
        description={`Actividad · ${integracion.cliente.nombre}`}
      />

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/integraciones"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
          )}
        >
          ← Integraciones
        </Link>
        <AdminWriteOnly>
          <IntegracionActions
            integracionId={integracion.id}
            activa={integracion.activa}
            plataforma="TIENDANUBE"
          />
        </AdminWriteOnly>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Estado</p>
          <p className="mt-1 font-semibold">{statusLabel}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Store {integracion.storeId}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Último webhook</p>
          <p className="mt-1 font-semibold">
            {formatDt(integracion.lastWebhookAt)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Sync 7d: {formatDt(integracion.ultimoSync)}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Outbound TN</p>
          <p className="mt-1 font-semibold">
            {formatDt(integracion.lastOutboundAt)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Reintentos pendientes: {outboundPending}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Envíos TN</p>
          <p className="mt-1 font-semibold">{integracion._count.envios}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Alertas ops: {alertas}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Importados / upd (7d)", value: imported },
          { label: "Ignorados (7d)", value: ignored },
          { label: "Req. dirección", value: requiresCorrection },
          { label: "Reintentando", value: retrying },
          { label: "Fallidos", value: failed },
        ].map((k) => (
          <div key={k.label} className="surface-card p-3">
            <p className="text-[11px] text-muted-foreground">{k.label}</p>
            <p className="text-lg font-semibold tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Eventos recientes</h2>
          <p className="text-xs text-muted-foreground">
            Inbox persistente — reprocesar no crea envíos duplicados
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2">Recibido</th>
                <th className="px-3 py-2">Evento</th>
                <th className="px-3 py-2">Pedido</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2">Resultado</th>
                <th className="px-3 py-2">Intentos</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {events.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-muted-foreground"
                  >
                    Sin eventos aún
                  </td>
                </tr>
              )}
              {events.map((ev) => (
                <tr key={ev.id} className="border-b last:border-0">
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {formatDt(ev.receivedAt)}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{ev.event}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {ev.externalOrderId ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant="outline" className="text-[10px]">
                      {ev.estado}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-xs">
                      {resultLabel(ev.resultado)}
                    </span>
                    {ev.resultadoDetalle && (
                      <p className="mt-0.5 max-w-xs truncate text-[10px] text-muted-foreground">
                        {ev.resultadoDetalle}
                      </p>
                    )}
                    {ev.lastError && (
                      <p className="mt-0.5 max-w-xs truncate text-[10px] text-red-600">
                        {ev.lastError}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-xs">
                    {ev.attempts}
                  </td>
                  <td className="px-3 py-2">
                    <AdminWriteOnly>
                      <TnWebhookReprocessButton eventId={ev.id} />
                    </AdminWriteOnly>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
