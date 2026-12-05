import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Package, XCircle } from "lucide-react";
import { requireChofer } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { ParadaCard } from "@/components/chofer/parada-card";
import { SalirARutaButton } from "@/components/chofer/salir-a-ruta-button";
import { ChoferLocationTracker } from "@/components/chofer/chofer-location-tracker";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import { buttonVariants } from "@/components/ui/button";
import { getChoferDiaView, getChoferUbicacionHabilitada } from "@/lib/rutas/chofer-dia";
import {
  etiquetaPedidoParada,
  etiquetaTiendaParada,
} from "@/lib/envio/paradas-chofer";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ codigo: string }>;
};

function EscaneoShell({
  children,
  codigo,
}: {
  children: React.ReactNode;
  codigo?: string;
}) {
  return (
    <div className="overscroll-contain-y bg-background bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.11),transparent_42%)] pb-safe">
      <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-10 pt-6">
        <header className="mb-6">
          <Link
            href="/chofer"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-4 -ml-2")}
          >
            <ArrowLeft className="mr-1 size-4" />
            Mi ruta
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="size-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-none">Escaneo</h1>
              {codigo && (
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">{codigo}</p>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function EscaneoError({
  title,
  message,
  codigo,
}: {
  title: string;
  message: string;
  codigo?: string;
}) {
  return (
    <EscaneoShell codigo={codigo}>
      <div className="surface-card flex flex-1 flex-col items-center justify-center p-8 text-center">
        <AlertTriangle className="mb-3 size-10 text-amber-500" />
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <Link
          href="/chofer"
          className={cn(buttonVariants({ variant: "default" }), "mt-6 min-h-11")}
        >
          Volver a mi ruta
        </Link>
      </div>
    </EscaneoShell>
  );
}

export default async function ChoferEscaneoPage({ params }: PageProps) {
  const session = await requireChofer();
  const { codigo } = await params;

  const envio = await prisma.envio.findUnique({
    where: { codigo },
    include: {
      ruta: { select: { id: true, choferId: true } },
      cliente: { select: { nombre: true } },
    },
  });

  if (!envio) notFound();

  if (!envio.ruta) {
    return (
      <EscaneoError
        codigo={codigo}
        title="Sin ruta asignada"
        message="Este envío no tiene ruta. Contactá al operador."
      />
    );
  }

  if (envio.ruta.choferId !== session.user.choferId) {
    return (
      <EscaneoError
        codigo={codigo}
        title="No es tu envío"
        message="Este paquete está asignado a otro chofer."
      />
    );
  }

  const dia = await getChoferDiaView(session.user.choferId!);
  const ubicacionHabilitada = await getChoferUbicacionHabilitada(
    session.user.choferId!,
  );
  const paradaDia = dia?.envios.find((e) => e.id === envio.id);

  const terminado = envio.estado === "ENTREGADO" || envio.estado === "FALLIDO";

  if (terminado) {
    const entregado = envio.estado === "ENTREGADO";
    return (
      <EscaneoShell codigo={codigo}>
        <div className="surface-card p-6 text-center">
          {entregado ? (
            <CheckCircle2 className="mx-auto mb-3 size-12 text-emerald-500" />
          ) : (
            <XCircle className="mx-auto mb-3 size-12 text-red-500" />
          )}
          <h2 className="text-lg font-semibold">
            {entregado ? "Entrega registrada" : "Incidencia registrada"}
          </h2>
          <p className="mt-2 font-medium">{envio.destinatario}</p>
          <div className="mt-4 flex justify-center">
            <EstadoBadge estado={envio.estado} />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {ESTADO_ENVIO_LABELS[envio.estado]}
          </p>
          <Link
            href="/chofer"
            className={cn(buttonVariants({ variant: "outline" }), "mt-6 min-h-11 w-full")}
          >
            Volver a mi ruta
          </Link>
        </div>
      </EscaneoShell>
    );
  }

  const paradaIniciada =
    envio.estado === "EN_CAMINO" ||
    envio.estado === "ENTREGADO" ||
    envio.estado === "FALLIDO";

  const puedeIniciar = envio.estado === "ASIGNADO";

  return (
    <EscaneoShell codigo={codigo}>
      {paradaIniciada && ubicacionHabilitada && (
        <ChoferLocationTracker
          rutaId={envio.ruta.id}
          activo={paradaIniciada}
        />
      )}

      <div className="space-y-3">
        {puedeIniciar && (
          <div className="overflow-hidden rounded-2xl border-2 border-primary/20 bg-primary/5 p-4 shadow-sm">
            <p className="mb-3 text-center text-sm text-muted-foreground">
              Iniciá la ruta para registrar la entrega
              {dia && dia.rutaCount > 1 && " (rutas acopladas del día)"}
            </p>
            <SalirARutaButton />
          </div>
        )}

        <ParadaCard
          parada={{
            id: envio.id,
            destinatario: envio.destinatario,
            direccion: envio.direccion,
            localidad: envio.localidad,
            lat: envio.lat,
            lng: envio.lng,
            telefono: envio.telefono,
            estado: envio.estado,
            // Mismo número fijo que en la lista de la jornada.
            numero: paradaDia?.ordenDisplay ?? envio.orden,
            notasEntrega: envio.notasEntrega,
            ventanaDesde: envio.ventanaDesde,
            ventanaHasta: envio.ventanaHasta,
            clienteNombre: etiquetaTiendaParada({
              tipoOrigen: envio.tipoOrigen,
              remitenteNombre: envio.remitenteNombre,
              clienteNombre: envio.cliente?.nombre,
            }),
            numeroPedido: etiquetaPedidoParada(envio),
            postergadoAt: paradaDia?.postergadoAt ?? null,
            tipoOrigen: envio.tipoOrigen,
            pagador: envio.pagador,
            precioServicio:
              envio.precioServicio != null
                ? Number(envio.precioServicio)
                : null,
            medioPagoPrevisto: envio.medioPagoPrevisto,
            estadoCobro: envio.estadoCobro,
          }}
          rutaIniciada={paradaIniciada}
          isActive={true}
          collapsed={false}
          autoOpenEntrega={true}
          mostrarCobro
        />
      </div>
    </EscaneoShell>
  );
}
