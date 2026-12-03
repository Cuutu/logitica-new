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
import { MlWebhookReprocessButton } from "@/components/integraciones/ml-webhook-reprocess-button";
import { TN_RESULT_LABELS } from "@/lib/tiendanube/results";
import { isMlUnmappedStatusAlert } from "@/lib/mercadolibre/alerts";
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

export default async function MercadolibreActividadPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  const integracion = await prisma.integracion.findFirst({
    where: {
      id,
      plataforma: "MERCADOLIBRE",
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

  const [events, counts, retrySamples, unmappedEnvios, unmappedCount] =
    await Promise.all([
    prisma.mercadolibreWebhookInbox.findMany({
      where: { integracionId: id },
      orderBy: { receivedAt: "desc" },
      take: 40,
    }),
    prisma.mercadolibreWebhookInbox.groupBy({
      by: ["resultado"],
      where: {
        integracionId: id,
        receivedAt: { gte: since7d },
        resultado: { not: null },
      },
      _count: true,
    }),
    prisma.mercadolibreWebhookInbox.findMany({
      where: {
        integracionId: id,
        notificationAttempts: { gt: 1 },
        receivedAt: { gte: since7d },
      },
      orderBy: [{ resource: "asc" }, { receivedAt: "asc" }],
      take: 30,
      select: {
        id: true,
        resource: true,
        topic: true,
        notificationAttempts: true,
        notificationSent: true,
        receivedAt: true,
        dedupeKey: true,
        receptionDuplicate: true,
      },
    }),
    prisma.envio.findMany({
      where: {
        integracionId: id,
        alertaOperativa: { startsWith: "ML status no mapeado" },
      },
      orderBy: { alertaOperativaAt: "desc" },
      take: 20,
      select: {
        id: true,
        destinatario: true,
        estado: true,
        mlLastStatus: true,
        mlLastSubstatus: true,
        alertaOperativa: true,
        alertaOperativaAt: true,
        externalId: true,
      },
    }),
    prisma.envio.count({
      where: {
        integracionId: id,
        alertaOperativa: { startsWith: "ML status no mapeado" },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={integracion.storeName ?? `ML ${integracion.storeId}`}
        description={`Webhooks crudos · ${integracion.cliente.nombre}`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/admin/integraciones"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          ← Integraciones
        </Link>
        <Badge variant={integracion.activa ? "default" : "secondary"}>
          {integracion.activa ? "Activa" : "Pausada"}
        </Badge>
        <span className="text-sm text-muted-foreground">
          {integracion._count.envios} envíos importados
        </span>
        <AdminWriteOnly>
          <IntegracionActions
            integracionId={integracion.id}
            activa={integracion.activa}
            plataforma="MERCADOLIBRE"
          />
        </AdminWriteOnly>
      </div>

      <div className="surface-card p-4 text-sm">
        <p className="font-medium">Resumen 7 días</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {counts.length === 0 ? (
            <span className="text-muted-foreground">Sin eventos procesados</span>
          ) : (
            counts.map((c) => (
              <Badge key={String(c.resultado)} variant="secondary">
                {resultLabel(c.resultado)}: {c._count}
              </Badge>
            ))
          )}
        </div>
      </div>

      <div className="surface-card p-4 text-sm">
        <p className="font-medium">
          Status ML no mapeado{" "}
          <Badge variant={unmappedCount > 0 ? "destructive" : "secondary"}>
            {unmappedCount}
          </Badge>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Envíos con status/substatus sin mapear. El estado no se adivina; quedan
          marcados para revisión.
        </p>
        {unmappedEnvios.length === 0 ? (
          <p className="mt-2 text-muted-foreground">Ninguno pendiente</p>
        ) : (
          <div className="mt-3 space-y-2">
            {unmappedEnvios.map((envio) => (
              <div
                key={envio.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-300/60 bg-amber-50/50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/30"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/envios/${envio.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {envio.destinatario}
                  </Link>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {envio.mlLastStatus}
                    {envio.mlLastSubstatus
                      ? ` · substatus=${envio.mlLastSubstatus}`
                      : ""}{" "}
                    · estado Tukit {envio.estado}
                  </p>
                  {envio.alertaOperativa &&
                  isMlUnmappedStatusAlert(envio.alertaOperativa) ? (
                    <p className="text-[11px] text-amber-900 dark:text-amber-100">
                      {envio.alertaOperativa}
                    </p>
                  ) : null}
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDt(envio.alertaOperativaAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="surface-card p-4 text-sm">
        <p className="font-medium">Reintentos ML (attempts &gt; 1)</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Sirve para validar si ML regenera <code>sent</code> en reintentos.
        </p>
        {retrySamples.length === 0 ? (
          <p className="mt-2 text-muted-foreground">Sin reintentos en 7 días</p>
        ) : (
          <div className="mt-3 space-y-2">
            {retrySamples.map((row) => (
              <div
                key={row.id}
                className="rounded border px-3 py-2 font-mono text-[11px]"
              >
                <div>
                  {row.resource} · attempts={row.notificationAttempts} · sent=
                  {row.notificationSent ?? "—"}
                </div>
                <div className="text-muted-foreground">
                  recv {formatDt(row.receivedAt)}
                  {row.receptionDuplicate ? " · dup recepción" : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Inbox webhooks (crudo)</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Payload y headers tal cual llegaron. Replay desde admin o CLI{" "}
            <code className="rounded bg-muted px-1">
              npx tsx scripts/mercadolibre-webhook-replay.ts
            </code>
          </p>
        </div>
        {events.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Sin webhooks todavía
          </p>
        ) : (
          <div className="divide-y">
            {events.map((ev) => (
              <div key={ev.id} className="space-y-2 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{ev.topic ?? "—"}</Badge>
                  <Badge
                    variant={
                      ev.estado === "FAILED"
                        ? "destructive"
                        : ev.estado === "PROCESSED"
                          ? "default"
                          : "secondary"
                    }
                  >
                    {ev.estado}
                  </Badge>
                  {ev.receptionDuplicate && (
                    <Badge variant="secondary">dup recepción</Badge>
                  )}
                  {ev.validationError && (
                    <Badge variant="destructive">{ev.validationError}</Badge>
                  )}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDt(ev.receivedAt)}
                    {ev.notificationAttempts != null
                      ? ` · att=${ev.notificationAttempts}`
                      : ""}
                  </span>
                  <AdminWriteOnly>
                    <MlWebhookReprocessButton eventId={ev.id} />
                  </AdminWriteOnly>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  {ev.resource ?? "—"} · {resultLabel(ev.resultado)}
                  {ev.resultadoDetalle ? ` · ${ev.resultadoDetalle}` : ""}
                </p>
                <details className="text-xs">
                  <summary className="cursor-pointer text-primary">
                    Ver payload crudo
                  </summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted/50 p-2 font-mono text-[10px] whitespace-pre-wrap break-all">
                    {ev.rawBody}
                  </pre>
                </details>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
