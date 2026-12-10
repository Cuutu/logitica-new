"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { canMarcarEntrega, isMarcarEventoIdempotent } from "@/lib/envio/marcar-evento";
import {
  parseReceptorEntrega,
  type ReceptorEntrega,
} from "@/lib/envio/receptor";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import { AUDIT_ENTREGA_UBICACION_SIMULADA, logAudit } from "@/lib/audit";
import { getLocationSimulationStatus } from "@/lib/location";
import { getChoferRutaIdsHoy } from "@/lib/rutas/chofer-dia";
import { iniciarRutaConEnviosEnCamino } from "@/lib/rutas/iniciar";

async function requireChoferAction() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("No autorizado");
  }

  const { resolveAuthorizedChofer } = await import("@/lib/chofer-profile");
  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });
  if ("error" in resolved) {
    throw new Error(resolved.error);
  }

  return {
    ...session,
    user: {
      ...session.user,
      choferId: resolved.choferId,
      logisticaId: resolved.logisticaId,
    },
  };
}

type ChoferSession = Awaited<ReturnType<typeof requireChoferAction>>;

type CobroEntregaInput = {
  cobro?: {
    importe: number | string;
    medioPago: string;
    tenedorFondos: string;
    observacion?: string;
    idempotencyKey?: string;
  };
  entregarSinCobrarMotivo?: string;
};

/**
 * Cobro opcional al entregar un particular con cobro pendiente.
 * El chofer no cobra por defecto (lo gestiona la logística): sin cobro ni motivo
 * no se hace nada y el estado de cobro queda como estaba.
 */
async function registrarCobroOpcional(
  session: ChoferSession,
  envioId: string,
  input: CobroEntregaInput,
): Promise<{ error?: string } | null> {
  const motivo = input.entregarSinCobrarMotivo?.trim();
  if (motivo) {
    const { registrarEntregarSinCobrar } = await import("@/lib/particulares/cobro");
    return registrarEntregarSinCobrar({
      envioId,
      logisticaId: session.user.logisticaId!,
      actorUserId: session.user.id,
      actorChoferId: session.user.choferId!,
      motivo,
    });
  }

  if (input.cobro) {
    const { registrarCobroEnvio } = await import("@/lib/particulares/cobro");
    return registrarCobroEnvio({
      envioId,
      logisticaId: session.user.logisticaId!,
      actorUserId: session.user.id,
      actorChoferId: session.user.choferId!,
      importe: input.cobro.importe,
      medioPago: input.cobro.medioPago,
      tenedorFondos: input.cobro.tenedorFondos,
      observacion: input.cobro.observacion,
      idempotencyKey: input.cobro.idempotencyKey,
    });
  }

  return null;
}

async function uploadBlob(file: File, prefix: string) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      error:
        "Falta BLOB_READ_WRITE_TOKEN. Creá un Blob store en Vercel y agregá el token en .env",
    };
  }

  if (file.size > 10 * 1024 * 1024) {
    return { error: "El archivo no puede superar 10 MB" };
  }

  try {
    const blob = await put(`${prefix}/${Date.now()}-${file.name}`, file, {
      access: "public",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return { url: blob.url };
  } catch {
    return { error: "Error al subir archivo. Verificá BLOB_READ_WRITE_TOKEN" };
  }
}

export async function salirARuta(rutaId?: string) {
  const session = await requireChoferAction();
  const choferId = session.user.choferId!;

  const rutaIds = rutaId ? [rutaId] : await getChoferRutaIdsHoy(choferId);
  if (rutaIds.length === 0) {
    return { error: "No hay rutas activas hoy" };
  }

  const rutas = await prisma.ruta.findMany({
    where: {
      id: { in: rutaIds },
      choferId,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
    },
    include: {
      envios: {
        select: {
          id: true,
          estado: true,
          codigo: true,
          ventanaDesde: true,
          ventanaHasta: true,
        },
      },
    },
  });

  if (rutas.length === 0) {
    return { error: "Ruta no encontrada" };
  }

  const pendientesAntes = rutas.flatMap((r) =>
    r.envios.filter((e) => e.estado === "ASIGNADO"),
  );
  if (pendientesAntes.length === 0) {
    return { error: "No hay paradas pendientes de iniciar" };
  }

  const iniciados: string[] = [];
  await prisma.$transaction(async (tx) => {
    for (const ruta of rutas) {
      const { envioIds } = await iniciarRutaConEnviosEnCamino(tx, {
        rutaId: ruta.id,
        choferId,
        userId: session.user.id,
        envios: ruta.envios,
      });
      iniciados.push(...envioIds);
    }
  });

  // No se avisa a todas las paradas al salir: solo a las próximas (el resto,
  // a medida que el chofer avanza). Ver avisarParadasProximas.
  if (iniciados.length > 0) {
    const { avisarParadasProximasAsync } = await import(
      "@/lib/notifications/paradas-proximas"
    );
    avisarParadasProximasAsync(choferId);
  }

  for (const envio of pendientesAntes) {
    revalidatePath(`/seguimiento/${envio.codigo}`);
    revalidatePath(`/chofer/escaneo/${envio.codigo}`);
  }
  revalidatePath("/chofer");
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");

  if (session.user.logisticaId) {
    const { notifyOnboardingRutaDespachada } = await import(
      "@/lib/rutas/iniciar"
    );
    await notifyOnboardingRutaDespachada(session.user.logisticaId);
  }

  return { success: true, paradas: iniciados.length };
}

export async function uploadFotoEntrega(formData: FormData) {
  await requireChoferAction();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Archivo requerido" };

  return uploadBlob(file, "entregas");
}

/**
 * La UI ya no captura firma. Se conserva solo para sincronizar entregas con
 * firma que hayan quedado en la cola offline de una versión anterior.
 */
export async function uploadFirmaEntrega(formData: FormData) {
  await requireChoferAction();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Firma requerida" };

  return uploadBlob(file, "firmas");
}

export async function marcarEvento(input: {
  envioId: string;
  estado: Extract<EstadoEnvio, "ENTREGADO" | "FALLIDO">;
  foto?: string;
  firma?: string;
  /** DNI completo de quien recibió — se valida y solo se persiste last4. */
  dni?: string;
  /** Quién recibió (TITULAR, FAMILIAR, PORTERO, VECINO, OTRO). Sin valor = TITULAR. */
  receptorTipo?: string;
  /** Nombre de quien recibió; obligatorio si no es el titular. */
  receptorNombre?: string;
  nota?: string;
  lat?: number;
  lng?: number;
  /**
   * Opcional (flujo de escaneo). El chofer no está obligado a cobrar:
   * si no viene cobro ni motivo, se entrega igual y el cobro queda como estaba.
   */
  cobro?: {
    importe: number | string;
    medioPago: string;
    /** LOGISTICA | CHOFER — quién quedó con el dinero */
    tenedorFondos: string;
    observacion?: string;
    idempotencyKey?: string;
  };
  entregarSinCobrarMotivo?: string;
}) {
  const session = await requireChoferAction();

  const envio = await prisma.envio.findUnique({
    where: { id: input.envioId },
    include: { ruta: true },
  });

  if (!envio?.ruta || envio.ruta.choferId !== session.user.choferId) {
    return { error: "Envío no asignado a tu ruta" };
  }

  // Reintento (cola offline / respuesta perdida): ya está en el estado pedido.
  if (isMarcarEventoIdempotent(envio.estado, input.estado)) {
    return { success: true };
  }

  const puede = canMarcarEntrega(envio.estado, input.estado);
  if (!puede.ok) {
    return { error: puede.error };
  }

  if (input.estado === "FALLIDO" && !input.nota?.trim()) {
    return { error: "Motivo obligatorio" };
  }

  let receptor: ReceptorEntrega | null = null;
  if (input.estado === "ENTREGADO") {
    const parsed = parseReceptorEntrega({
      receptorTipo: input.receptorTipo,
      receptorNombre: input.receptorNombre,
      dni: input.dni,
    });
    if (!parsed.ok) return { error: parsed.error };
    receptor = parsed.value;

    const cobroPendiente =
      envio.tipoOrigen === "PARTICULAR" &&
      envio.pagador === "DESTINATARIO" &&
      (envio.estadoCobro ?? "PENDIENTE") === "PENDIENTE";

    if (cobroPendiente) {
      const cobro = await registrarCobroOpcional(session, envio.id, input);
      if (cobro && "error" in cobro && cobro.error) return { error: cobro.error };
    }
  }

  try {
    await prisma.$transaction([
      prisma.eventoEnvio.create({
        data: {
          envioId: input.envioId,
          estado: input.estado,
          foto: input.foto ?? null,
          firma: input.firma ?? null,
          dniLast4: receptor?.dniLast4 ?? null,
          receptorTipo: receptor?.receptorTipo ?? null,
          receptorNombre: receptor?.receptorNombre ?? null,
          nota: input.nota?.trim() ?? null,
          lat: input.lat ?? null,
          lng: input.lng ?? null,
        },
      }),
      prisma.envio.update({
        where: { id: input.envioId },
        // Al cerrar la parada se limpia "Reintentar más tarde".
        data: { estado: input.estado, postergadoAt: null },
      }),
    ]);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (
      msg.includes("dniLast4") ||
      msg.includes("receptor") ||
      msg.includes("postergadoAt") ||
      msg.includes("does not exist") ||
      msg.includes("P2022")
    ) {
      return {
        error:
          "Falta migrar la base. Corré: npx prisma migrate deploy",
      };
    }
    console.error("[marcarEvento]", e);
    return { error: "No se pudo registrar la entrega. Probá de nuevo." };
  }

  // Modo ubicación simulada: se decide en el server (no se confía en el cliente).
  // Toda entrega/incidencia queda auditada para poder identificar los datos de
  // prueba, y no se disparan efectos externos (Tiendanube, avisos a destinatarios).
  const simulacion = getLocationSimulationStatus();
  if (simulacion.enabled) {
    const detalle = JSON.stringify({
      estado: input.estado,
      envioId: input.envioId,
      codigo: envio.codigo,
      userId: session.user.id,
      choferId: session.user.choferId,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      at: new Date().toISOString(),
      efectosExternos: "omitidos",
    });
    console.warn("[ubicacion-simulada]", detalle);
    try {
      await logAudit({
        userId: session.user.id,
        logisticaId: session.user.logisticaId ?? null,
        accion: AUDIT_ENTREGA_UBICACION_SIMULADA,
        entidad: "Envio",
        entidadId: input.envioId,
        detalle,
      });
    } catch (e) {
      console.error("[ubicacion-simulada] no se pudo auditar", e);
    }
  }

  if (input.estado === "ENTREGADO" && !simulacion.enabled) {
    const { syncTiendanubeEntregaAsync } = await import(
      "@/lib/tiendanube/sync-outbound"
    );
    syncTiendanubeEntregaAsync(input.envioId);

    const { notifyEnvioEntregadoAsync } = await import("@/lib/notifications/envio");
    notifyEnvioEntregadoAsync(input.envioId);
  }

  if (input.estado === "ENTREGADO" && session.user.logisticaId) {
    const { scheduleOnboardingReconcile } = await import(
      "@/lib/onboarding/reconcile"
    );
    scheduleOnboardingReconcile(session.user.logisticaId);
  }

  if (input.estado === "FALLIDO" && !simulacion.enabled) {
    const { notifyEnvioFallidoAsync } = await import("@/lib/notifications/envio");
    notifyEnvioFallidoAsync(input.envioId, input.nota);
  }

  if (!simulacion.enabled) {
    const { avisarParadasProximasAsync } = await import(
      "@/lib/notifications/paradas-proximas"
    );
    avisarParadasProximasAsync(envio.ruta.choferId);
  }

  const rutaFinalizada = await maybeFinalizeRutaIfCompleta(envio.ruta.id);

  revalidatePath("/chofer");
  revalidatePath(`/seguimiento/${envio.codigo}`);
  if (rutaFinalizada) {
    revalidatePath("/admin/rutas");
    revalidatePath(`/admin/rutas/${envio.rutaId}`);
    revalidatePath("/admin/choferes");
    revalidatePath(`/admin/choferes/${envio.ruta.choferId}`);
    revalidatePath("/admin/inicio");
  }
  return { success: true };
}

/**
 * "Reintentar más tarde": la parada NO se cierra; pasa al final de las pendientes
 * (Envio.postergadoAt = ahora) y mantiene su número. Después se puede entregar o
 * marcar fallida normalmente (eso limpia postergadoAt).
 */
export async function postergarParada(envioId: string) {
  const session = await requireChoferAction();

  const envio = await prisma.envio.findUnique({
    where: { id: envioId },
    select: {
      id: true,
      codigo: true,
      estado: true,
      rutaId: true,
      ruta: { select: { choferId: true, estado: true, finishedAt: true } },
    },
  });

  if (!envio?.ruta || envio.ruta.choferId !== session.user.choferId) {
    return { error: "Envío no asignado a tu ruta" };
  }
  if (envio.ruta.estado === "FINALIZADA" || envio.ruta.finishedAt) {
    return { error: "La ruta ya está cerrada" };
  }
  if (envio.estado !== "EN_CAMINO" && envio.estado !== "ASIGNADO") {
    return { error: "Esta parada ya está cerrada" };
  }

  const postergadoAt = new Date();
  const updated = await prisma.envio.updateMany({
    where: {
      id: envio.id,
      rutaId: envio.rutaId,
      estado: { in: ["EN_CAMINO", "ASIGNADO"] },
    },
    data: { postergadoAt },
  });
  if (updated.count !== 1) {
    return { error: "La parada cambió mientras tanto. Actualizá la ruta." };
  }

  const { avisarParadasProximasAsync } = await import(
    "@/lib/notifications/paradas-proximas"
  );
  avisarParadasProximasAsync(envio.ruta.choferId);

  revalidatePath("/chofer");
  revalidatePath(`/chofer/escaneo/${envio.codigo}`);
  return { success: true as const, postergadoAt: postergadoAt.toISOString() };
}

export async function subscribeChoferPush(subscription: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  const session = await requireChoferAction();
  const choferId = session.user.choferId!;

  if (!subscription.endpoint?.trim()) {
    return { error: "Suscripción inválida" };
  }

  await prisma.choferPushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    create: {
      choferId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    update: {
      choferId,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
  });

  return { success: true };
}

export async function unsubscribeChoferPush(endpoint?: string) {
  const session = await requireChoferAction();
  const choferId = session.user.choferId!;

  await prisma.choferPushSubscription.deleteMany({
    where: endpoint ? { choferId, endpoint } : { choferId },
  });

  return { success: true };
}

export async function signOutChofer() {
  await signOut({ redirectTo: "/login" });
}
