import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioCodigoSharePanel } from "@/components/cliente/envio-codigo-actions";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = { params: Promise<{ id: string }> };

export default async function ClienteEnvioDetailPage({ params }: PageProps) {
  const session = await requireCliente();
  const { id } = await params;

  const envio = await prisma.envio.findFirst({
    where: { id, clienteId: session.user.clienteId! },
    include: {
      eventos: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!envio) notFound();

  const trackingUrl = buildTrackingUrl(envio.codigo);
  const numero = formatNumeroEnvio(envio.codigo);

  return (
    <div className="space-y-6">
      <Link
        href="/cliente/envios"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2")}
      >
        ← Envíos
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{envio.destinatario}</h1>
          <p className="mt-1 font-mono text-sm text-primary">Nº {numero}</p>
        </div>
        <EstadoBadge estado={envio.estado} />
      </div>

      <EnvioCodigoSharePanel codigo={envio.codigo} trackingUrl={trackingUrl} />

      <dl className="surface-card divide-y text-sm">
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Dirección</dt>
          <dd className="sm:col-span-2">{envio.direccion}</dd>
        </div>
        {envio.telefono && (
          <div className="grid gap-1 p-4 sm:grid-cols-3">
            <dt className="text-muted-foreground">Teléfono</dt>
            <dd className="sm:col-span-2">{envio.telefono}</dd>
          </div>
        )}
        {envio.email ? (
          <div className="grid gap-1 p-4 sm:grid-cols-3">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="sm:col-span-2">{envio.email}</dd>
          </div>
        ) : null}
        {envio.notasEntrega && (
          <div className="grid gap-1 p-4 sm:grid-cols-3">
            <dt className="text-muted-foreground">Notas</dt>
            <dd className="sm:col-span-2">{envio.notasEntrega}</dd>
          </div>
        )}
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Estado</dt>
          <dd className="sm:col-span-2">{ESTADO_ENVIO_LABELS[envio.estado]}</dd>
        </div>
      </dl>

      {envio.eventos.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Historial</h2>
          <ol className="space-y-2">
            {envio.eventos.map((ev) => (
              <li key={ev.id} className="surface-card p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <EstadoBadge estado={ev.estado} />
                  <time className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("es-AR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(ev.createdAt)}
                  </time>
                </div>
                {ev.nota && (
                  <p className="mt-2 text-muted-foreground">{ev.nota}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
