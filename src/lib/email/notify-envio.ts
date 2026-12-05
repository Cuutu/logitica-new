import { prisma } from "@/lib/prisma";
import { buildTrackingUrl } from "@/lib/etiquetas/app-url";
import { isEmailConfigured } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import {
  envioEnCaminoEmail,
  envioEntregadoEmail,
  envioFallidoEmail,
  envioProximoEmail,
  envioRecibidoEmail,
  type EnvioEmailContext,
} from "@/lib/email/templates";
import { buildTiendaPublica } from "@/lib/seguimiento-tienda";

async function loadEnvioForEmail(envioId: string) {
  return prisma.envio.findUnique({
    where: { id: envioId },
    select: {
      id: true,
      codigo: true,
      destinatario: true,
      email: true,
      direccion: true,
      notasEntrega: true,
      ventanaDesde: true,
      ventanaHasta: true,
      createdAt: true,
      updatedAt: true,
      estado: true,
      tipoOrigen: true,
      cliente: {
        select: {
          nombre: true,
          telefono: true,
          email: true,
          systemKey: true,
          seguimientoMostrarWhatsapp: true,
          seguimientoMostrarTelefono: true,
          seguimientoMostrarEmail: true,
        },
      },
      ruta: {
        select: {
          chofer: {
            select: {
              user: { select: { nombre: true } },
            },
          },
        },
      },
      eventos: {
        orderBy: { createdAt: "asc" },
        select: { estado: true, createdAt: true },
      },
    },
  });
}

function firstName(nombre: string) {
  return nombre.split(" ")[0] || nombre;
}

function eventAt(
  eventos: { estado: string; createdAt: Date }[],
  estado: string,
) {
  return eventos.find((e) => e.estado === estado)?.createdAt ?? null;
}

function buildContext(
  envio: NonNullable<Awaited<ReturnType<typeof loadEnvioForEmail>>>,
): EnvioEmailContext {
  const enCaminoAt = eventAt(envio.eventos, "EN_CAMINO");
  const entregadoAt = eventAt(envio.eventos, "ENTREGADO");
  const fallidoAt = eventAt(envio.eventos, "FALLIDO");
  const tienda = buildTiendaPublica(envio.cliente, envio.tipoOrigen);

  return {
    nombre: firstName(envio.destinatario),
    codigo: envio.codigo,
    direccion: envio.direccion,
    trackingUrl: buildTrackingUrl(envio.codigo),
    tiendaNombre: tienda?.nombre ?? null,
    tiendaTelefono: tienda?.telefono ?? null,
    tiendaEmail: tienda?.email ?? null,
    choferNombre: envio.ruta?.chofer.user.nombre ?? null,
    ventanaDesde: envio.ventanaDesde,
    ventanaHasta: envio.ventanaHasta,
    notasEntrega: envio.notasEntrega,
    createdAt: envio.createdAt,
    enviadoAt: enCaminoAt ?? envio.updatedAt,
    entregadoAt,
    fallidoAt,
  };
}

export async function notifyEnvioCreadoEmail(envioId: string) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForEmail(envioId);
  if (!envio?.email?.trim()) return { skipped: true as const, reason: "Sin email" };

  const content = envioRecibidoEmail(buildContext(envio));
  const result = await sendEmail({ to: envio.email.trim(), ...content });

  if (!result.sent) {
    console.error("[email:creado]", envio.codigo, result.error);
  }

  return result;
}

export function notifyEnvioCreadoEmailAsync(envioId: string) {
  void notifyEnvioCreadoEmail(envioId);
}

export async function notifyEnvioEnCaminoEmail(envioId: string) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForEmail(envioId);
  if (!envio?.email?.trim()) return { skipped: true as const, reason: "Sin email" };

  const content = envioEnCaminoEmail(buildContext(envio));
  const result = await sendEmail({ to: envio.email.trim(), ...content });

  if (!result.sent) {
    console.error("[email:en_camino]", envio.codigo, result.error);
  }

  return result;
}

/** Aviso "tu pedido está cerca" (pocas entregas antes de la suya). */
export async function notifyEnvioProximoEmail(envioId: string, enviosAntes: number) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForEmail(envioId);
  if (!envio?.email?.trim()) return { skipped: true as const, reason: "Sin email" };

  const content = envioProximoEmail({ ...buildContext(envio), enviosAntes });
  const result = await sendEmail({ to: envio.email.trim(), ...content });

  if (!result.sent) {
    console.error("[email:proximo]", envio.codigo, result.error);
  }

  return result;
}

export async function notifyEnvioEntregadoEmail(envioId: string) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForEmail(envioId);
  if (!envio?.email?.trim()) return { skipped: true as const, reason: "Sin email" };

  const content = envioEntregadoEmail(buildContext(envio));
  const result = await sendEmail({ to: envio.email.trim(), ...content });

  if (!result.sent) {
    console.error("[email:entregado]", envio.codigo, result.error);
  }

  return result;
}

export async function notifyEnvioFallidoEmail(envioId: string, motivo?: string) {
  if (!isEmailConfigured()) return { skipped: true as const };

  const envio = await loadEnvioForEmail(envioId);
  if (!envio?.email?.trim()) return { skipped: true as const, reason: "Sin email" };

  const motivoTrimmed = motivo?.trim();
  const content = envioFallidoEmail({
    ...buildContext(envio),
    motivo: motivoTrimmed ? motivoTrimmed.slice(0, 200) : undefined,
  });
  const result = await sendEmail({ to: envio.email.trim(), ...content });

  if (!result.sent) {
    console.error("[email:fallido]", envio.codigo, result.error);
  }

  return result;
}

export function notifyEnvioEnCaminoEmailAsync(envioId: string) {
  void notifyEnvioEnCaminoEmail(envioId);
}

export function notifyEnvioEntregadoEmailAsync(envioId: string) {
  void notifyEnvioEntregadoEmail(envioId);
}

export function notifyEnvioFallidoEmailAsync(envioId: string, motivo?: string) {
  void notifyEnvioFallidoEmail(envioId, motivo);
}
