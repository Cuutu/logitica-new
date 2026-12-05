import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { EnvioCodigoSharePanel } from "@/components/cliente/envio-codigo-actions";
import { ClienteEnvioPendienteActions } from "@/components/cliente/cliente-envio-pendiente-actions";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import { formatVentana } from "@/lib/email/templates/utils";
import { formatDateTimeAr } from "@/lib/timezone-ar";
import {
  buildIntentoFallido,
  buildPruebaEntrega,
  puedeCancelarEnvioCliente,
  puedeEditarEnvioCliente,
} from "@/lib/cliente-envio-detalle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageProps = { params: Promise<{ id: string }> };

function Fila({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 p-4 sm:grid-cols-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="sm:col-span-2">{children}</dd>
    </div>
  );
}

function FotoLink({ src, alt }: { src: string; alt: string }) {
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-fit overflow-hidden rounded-xl border bg-muted/30"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="max-h-64 w-auto max-w-full object-contain"
        loading="lazy"
      />
    </a>
  );
}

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
  const ventana = formatVentana(envio.ventanaDesde, envio.ventanaHasta);
  const prueba = buildPruebaEntrega(envio.estado, envio.eventos);
  const fallido = buildIntentoFallido(envio.estado, envio.eventos);
  const edicion = puedeEditarEnvioCliente(envio);
  const cancelacion = puedeCancelarEnvioCliente(envio);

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

      {edicion.ok ? (
        <div className="space-y-2">
          <ClienteEnvioPendienteActions
            envio={{
              id: envio.id,
              destinatario: envio.destinatario,
              telefono: envio.telefono,
              email: envio.email,
              direccion: envio.direccion,
              localidad: envio.localidad,
              notasEntrega: envio.notasEntrega,
              ventanaDesde: envio.ventanaDesde,
              ventanaHasta: envio.ventanaHasta,
            }}
            cancelacionBloqueada={cancelacion.ok ? null : cancelacion.motivo}
          />
          <p className="text-xs text-muted-foreground">
            {cancelacion.ok
              ? "Podés editarlo o cancelarlo hasta que la logística lo sume a una ruta."
              : "Podés editarlo hasta que la logística lo sume a una ruta."}
          </p>
        </div>
      ) : envio.estado !== "ENTREGADO" && envio.estado !== "CANCELADO" ? (
        <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
          Ya no se puede editar ni cancelar desde acá. {edicion.motivo}
        </p>
      ) : null}

      <EnvioCodigoSharePanel codigo={envio.codigo} trackingUrl={trackingUrl} />

      {prueba ? (
        <section className="space-y-3">
          <h2 className="font-semibold">Prueba de entrega</h2>
          <dl className="surface-card divide-y text-sm">
            <Fila label="Entregado">{formatDateTimeAr(prueba.entregadoAt)}</Fila>
            <Fila label="Recibió">
              {prueba.receptor ?? (
                <span className="text-muted-foreground">Sin dato</span>
              )}
            </Fila>
            {prueba.documento ? (
              <Fila label="Documento">
                <span className="font-mono">{prueba.documento}</span>
              </Fila>
            ) : null}
            {ventana ? <Fila label="Ventana horaria">{ventana}</Fila> : null}
            {prueba.foto ? (
              <Fila label="Foto">
                <FotoLink src={prueba.foto} alt="Foto de la entrega" />
              </Fila>
            ) : null}
            {prueba.firma ? (
              <Fila label="Firma">
                <FotoLink src={prueba.firma} alt="Firma de quien recibió" />
              </Fila>
            ) : null}
          </dl>
        </section>
      ) : null}

      {fallido ? (
        <section className="space-y-3">
          <h2 className="font-semibold">Intento de entrega fallido</h2>
          <dl className="surface-card divide-y text-sm">
            <Fila label="Intento">{formatDateTimeAr(fallido.fallidoAt)}</Fila>
            <Fila label="Motivo">
              {fallido.motivo ?? (
                <span className="text-muted-foreground">Sin motivo cargado</span>
              )}
            </Fila>
            {fallido.foto ? (
              <Fila label="Foto">
                <FotoLink src={fallido.foto} alt="Foto del intento" />
              </Fila>
            ) : null}
          </dl>
        </section>
      ) : null}

      <dl className="surface-card divide-y text-sm">
        <Fila label="Dirección">{envio.direccion}</Fila>
        {envio.localidad ? <Fila label="Localidad">{envio.localidad}</Fila> : null}
        {envio.telefono ? <Fila label="Teléfono">{envio.telefono}</Fila> : null}
        {envio.email ? <Fila label="Email">{envio.email}</Fila> : null}
        {ventana && !prueba ? <Fila label="Ventana horaria">{ventana}</Fila> : null}
        {envio.notasEntrega ? <Fila label="Notas">{envio.notasEntrega}</Fila> : null}
        <Fila label="Estado">{ESTADO_ENVIO_LABELS[envio.estado]}</Fila>
        {envio.estado === "CANCELADO" && envio.canceladoAt ? (
          <Fila label="Cancelado">
            {formatDateTimeAr(envio.canceladoAt)}
            {envio.canceladoMotivo ? ` · ${envio.canceladoMotivo}` : ""}
          </Fila>
        ) : null}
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
                    {formatDateTimeAr(ev.createdAt)}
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
