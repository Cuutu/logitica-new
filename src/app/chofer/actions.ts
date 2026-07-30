"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { canMarcarEntrega, isMarcarEventoIdempotent } from "@/lib/envio/marcar-evento";
import { parseDni } from "@/lib/envio/dni";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import { getChoferRutaIdsHoy } from "@/lib/rutas/chofer-dia";
import { formatVentana } from "@/lib/email/templates/utils";

async function requireChoferAction() {
  const session = await auth();
  if (!session?.user || session.user.rol !== "CHOFER" || !session.user.choferId) {
    throw new Error("No autorizado");
  }
  return session;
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

  const rutaIds = rutaId ? [rutaId] : await getChoferRutaIdsHoy(session.user.choferId!);
  if (rutaIds.length === 0) {
    return { error: "No hay rutas activas hoy" };
  }

  const rutas = await prisma.ruta.findMany({
    where: {
      id: { in: rutaIds },
      choferId: session.user.choferId,
      estado: "EN_CURSO",
    },
    include: { envios: true },
  });

  if (rutas.length === 0) {
    return { error: "Ruta no encontrada" };
  }

  const pendientes = rutas.flatMap((r) =>
    r.envios.filter((e) => e.estado === "ASIGNADO"),
  );

  if (pendientes.length === 0) {
    return { error: "No hay paradas pendientes de iniciar" };
  }

  await prisma.$transaction(
    pendientes.flatMap((envio) => {
      const eta =
        formatVentana(envio.ventanaDesde, envio.ventanaHasta) ||
        "hoy en tu franja";
      return [
        prisma.eventoEnvio.create({
          data: {
            envioId: envio.id,
            estado: "EN_CAMINO",
            nota: `Salió a repartir · ETA ${eta}`,
          },
        }),
        prisma.envio.update({
          where: { id: envio.id },
          data: { estado: "EN_CAMINO" },
        }),
      ];
    }),
  );

  const { notifyEnvioEnCaminoAsync } = await import("@/lib/notifications/envio");
  for (const envio of pendientes) {
    notifyEnvioEnCaminoAsync(envio.id);
  }

  for (const envio of pendientes) {
    revalidatePath(`/seguimiento/${envio.codigo}`);
    revalidatePath(`/chofer/escaneo/${envio.codigo}`);
  }
  revalidatePath("/chofer");
  revalidatePath("/admin/rutas");
  return { success: true, paradas: pendientes.length };
}

export async function uploadFotoEntrega(formData: FormData) {
  await requireChoferAction();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Archivo requerido" };

  return uploadBlob(file, "entregas");
}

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
  /** DNI completo del receptor — se valida y solo se persiste last4. */
  dni?: string;
  nota?: string;
  lat?: number;
  lng?: number;
}) {
  const session = await requireChoferAction();

  const envio = await prisma.envio.findUnique({
    where: { id: input.envioId },
    include: { ruta: true },
  });

  if (!envio?.ruta || envio.ruta.choferId !== session.user.choferId) {
    return { error: "Envío no asignado a tu ruta" };
  }

  let dniLast4: string | null = null;
  if (input.estado === "ENTREGADO") {
    const parsed = parseDni(input.dni ?? "");
    if (!parsed.ok) return { error: parsed.error };
    dniLast4 = parsed.last4;
  }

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

  try {
    await prisma.$transaction([
      prisma.eventoEnvio.create({
        data: {
          envioId: input.envioId,
          estado: input.estado,
          foto: input.foto ?? null,
          firma: input.firma ?? null,
          dniLast4,
          nota: input.nota?.trim() ?? null,
          lat: input.lat ?? null,
          lng: input.lng ?? null,
        },
      }),
      prisma.envio.update({
        where: { id: input.envioId },
        data: { estado: input.estado },
      }),
    ]);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (
      msg.includes("dniLast4") ||
      msg.includes("does not exist") ||
      msg.includes("P2022")
    ) {
      return {
        error:
          "Falta migrar la base (columna dniLast4). Corré: npx prisma migrate deploy",
      };
    }
    console.error("[marcarEvento]", e);
    return { error: "No se pudo registrar la entrega. Probá de nuevo." };
  }

  if (input.estado === "ENTREGADO") {
    const { syncTiendanubeEntregaAsync } = await import(
      "@/lib/tiendanube/sync-outbound"
    );
    syncTiendanubeEntregaAsync(input.envioId);

    const { notifyEnvioEntregadoAsync } = await import("@/lib/notifications/envio");
    notifyEnvioEntregadoAsync(input.envioId);
  }

  if (input.estado === "FALLIDO") {
    const { notifyEnvioFallidoAsync } = await import("@/lib/notifications/envio");
    notifyEnvioFallidoAsync(input.envioId, input.nota);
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
