"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  clienteWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import { signPayload, decryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  isTiendanubeConfigured,
  tiendanubeAuthorizeUrl,
  tiendanubeWebhookUrl,
} from "@/lib/tiendanube/config";
import {
  exchangeTiendanubeCode,
  registerTiendanubeWebhooks,
  testTiendanubeConnection,
} from "@/lib/tiendanube/client";
import { finishTiendanubeConnection } from "@/lib/tiendanube/connect";
import { syncTiendanubeRecentOrders } from "@/lib/tiendanube/ingest";
import { syncTiendanubeEntrega } from "@/lib/tiendanube/sync-outbound";
import { diagnoseTiendanubeIntegracion } from "@/lib/tiendanube/diagnose";
import {
  isMercadolibreConfigured,
  mercadolibreAuthorizeUrl,
} from "@/lib/mercadolibre/config";
import {
  exchangeMercadolibreCode,
  getMercadolibreAccessToken,
  testMercadolibreConnection,
} from "@/lib/mercadolibre/client";
import { finishMercadolibreConnection } from "@/lib/mercadolibre/connect";
import { syncMercadolibreRecentOrders } from "@/lib/mercadolibre/ingest";

export async function getTiendanubeConnectUrl(
  clienteId: string,
  storeSlug?: string,
) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!isTiendanubeConfigured()) {
    return { error: "Configurá TIENDANUBE_APP_ID y TIENDANUBE_APP_SECRET en el servidor" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: "/admin/integraciones",
  });

  return { url: tiendanubeAuthorizeUrl(state, storeSlug) };
}

export async function getMercadolibreConnectUrl(clienteId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!isMercadolibreConfigured()) {
    return {
      error:
        "Configurá MERCADOLIBRE_APP_ID y MERCADOLIBRE_APP_SECRET en el servidor",
    };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: "/admin/integraciones",
  });

  return { url: mercadolibreAuthorizeUrl(state) };
}

export async function connectMercadolibreWithOAuthCode(input: {
  clienteId: string;
  code: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const code = input.code.trim();
  if (!input.clienteId || !code) {
    return { error: "Cliente y code OAuth requeridos" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  if (!isMercadolibreConfigured()) {
    return { error: "Faltan MERCADOLIBRE_APP_ID / SECRET en Vercel" };
  }

  try {
    const token = await exchangeMercadolibreCode(code);
    const { integracion, storeName } = await finishMercadolibreConnection({
      clienteId: input.clienteId,
      userId: String(token.user_id),
      token,
      source: "oauth",
    });

    await logAudit({
      userId: session.user.id,
      accion: "CONECTAR_INTEGRACION",
      entidad: "Integracion",
      entidadId: integracion.id,
      detalle: `Mercado Libre ${storeName} (code manual)`,
    });

    revalidatePath("/admin/integraciones");
    revalidatePath("/admin/envios");
    return { success: true, storeName, storeId: String(token.user_id) };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Code inválido o vencido",
    };
  }
}

/** Cuando TN redirige mal pero el code quedó en la URL (vence en ~5 min) */
export async function connectTiendanubeWithOAuthCode(input: {
  clienteId: string;
  code: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const code = input.code.trim();
  if (!input.clienteId || !code) {
    return { error: "Cliente y code OAuth requeridos" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  if (!isTiendanubeConfigured()) {
    return { error: "Faltan TIENDANUBE_APP_ID / SECRET en Vercel" };
  }

  try {
    const token = await exchangeTiendanubeCode(code);
    const storeId = String(token.user_id);
    const { integracion, storeName } = await finishTiendanubeConnection({
      clienteId: input.clienteId,
      storeId,
      accessToken: token.access_token,
      source: "oauth",
    });

    await logAudit({
      userId: session.user.id,
      accion: "CONECTAR_INTEGRACION",
      entidad: "Integracion",
      entidadId: integracion.id,
      detalle: `Tiendanube ${storeName} (code manual)`,
    });

    revalidatePath("/admin/integraciones");
    revalidatePath("/admin/envios");
    return { success: true, storeName, storeId };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Code inválido o vencido (duración ~5 min)",
    };
  }
}

export async function connectTiendanubeManual(input: {
  clienteId: string;
  storeId: string;
  accessToken: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const storeId = input.storeId.trim();
  const token = input.accessToken.trim();
  if (!input.clienteId || !storeId || !token) {
    return { error: "Completá cliente, store ID y access token" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  if (/^[a-f0-9]{32,64}$/i.test(token)) {
    return {
      error:
        "Eso parece un code OAuth, no un access token. Usá la sección «Pegar code OAuth» o intercambialo en Partners.",
    };
  }

  try {
    await testTiendanubeConnection(storeId, token);
    const { integracion, storeName } = await finishTiendanubeConnection({
      clienteId: input.clienteId,
      storeId,
      accessToken: token,
      source: "manual",
    });

    await logAudit({
      userId: session.user.id,
      accion: "CONECTAR_INTEGRACION",
      entidad: "Integracion",
      entidadId: integracion.id,
      detalle: `Tiendanube ${storeName}`,
    });

    revalidatePath("/admin/integraciones");
    return { success: true, storeName };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "No se pudo conectar",
    };
  }
}

export async function diagnoseTiendanube(integracionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const owned = await prisma.integracion.findFirst({
    where: { id: integracionId, cliente: clienteWhereLogistica(logisticaId) },
    select: { id: true },
  });
  if (!owned) return { error: "Integración no encontrada" };

  return diagnoseTiendanubeIntegracion(integracionId);
}

export async function syncTiendanubeEntregaManual(envioId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envio = await prisma.envio.findFirst({
    where: { id: envioId, ...envioWhereLogistica(logisticaId) },
    select: { id: true },
  });
  if (!envio) return { error: "Envío no encontrado" };

  const result = await syncTiendanubeEntrega(envioId);
  if (!result.ok && result.skipped) {
    return { error: result.reason ?? "Envío no es de Tiendanube" };
  }
  if (!result.ok) {
    return { error: result.error ?? "Sync falló — ver log integraciones" };
  }

  revalidatePath("/admin/integraciones");
  revalidatePath(`/admin/envios/${envioId}`);
  return { success: true, method: result.method };
}

export async function syncIntegracion(integracionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const integracion = await prisma.integracion.findFirst({
    where: { id: integracionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!integracion?.activa) return { error: "Integración no encontrada" };

  try {
    if (integracion.plataforma === "MERCADOLIBRE") {
      const results = await syncMercadolibreRecentOrders(integracionId);
      const created = results.filter((r) => r.status === "created").length;
      const skipped = results.filter((r) => r.status === "skipped").length;
      await logAudit({
        userId: session.user.id,
        accion: "SYNC_INTEGRACION",
        entidad: "Integracion",
        entidadId: integracionId,
        detalle: `${created} nuevos, ${skipped} omitidos`,
      });
      revalidatePath("/admin/integraciones");
      revalidatePath("/admin/envios");
      return { success: true, created, skipped, total: results.length };
    }

    const summary = await syncTiendanubeRecentOrders(integracionId);
    await logAudit({
      userId: session.user.id,
      accion: "SYNC_INTEGRACION",
      entidad: "Integracion",
      entidadId: integracionId,
      detalle: `TN reconcile: ${summary.imported} imp, ${summary.updated} upd, ${summary.ignored} ign`,
    });

    revalidatePath("/admin/integraciones");
    revalidatePath("/admin/envios");
    revalidatePath(`/admin/integraciones/tiendanube/${integracionId}`);
    return {
      success: true,
      created: summary.imported,
      skipped: summary.ignored + summary.updated,
      total: summary.reviewed,
      summary,
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Sync falló",
    };
  }
}

export async function toggleIntegracion(integracionId: string, activa: boolean) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const integracion = await prisma.integracion.findFirst({
    where: { id: integracionId, cliente: clienteWhereLogistica(logisticaId) },
    select: { id: true },
  });
  if (!integracion) return { error: "Integración no encontrada" };

  await prisma.integracion.update({
    where: { id: integracionId },
    data: { activa },
  });

  revalidatePath("/admin/integraciones");
  return { success: true };
}

export async function reregisterWebhooks(integracionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const integracion = await prisma.integracion.findFirst({
    where: { id: integracionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!integracion) return { error: "No encontrada" };

  if (integracion.plataforma === "MERCADOLIBRE") {
    try {
      const ctx = await getMercadolibreAccessToken(integracionId);
      if (!ctx) return { error: "Integración inactiva" };
      await testMercadolibreConnection(
        integracion.storeId,
        ctx.accessToken,
      );
      await logIntegracion({
        integracionId,
        mensaje: "Conexión ML verificada (webhooks en panel ML)",
      });
      revalidatePath("/admin/integraciones");
      return { success: true };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "Error conexión ML",
      };
    }
  }

  const token = decryptSecret(integracion.accessToken);

  try {
    await registerTiendanubeWebhooks(
      integracion.storeId,
      token,
      tiendanubeWebhookUrl(integracion.id),
    );
    await logIntegracion({
      integracionId,
      mensaje: "Webhooks re-registrados",
    });
    revalidatePath("/admin/integraciones");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error webhooks",
    };
  }
}

export async function reprocessTiendanubeWebhook(eventId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const row = await prisma.integracionWebhookEvent.findFirst({
    where: {
      id: eventId,
      logisticaId,
      plataforma: "TIENDANUBE",
    },
    select: { id: true, integracionId: true },
  });
  if (!row) return { error: "Evento no encontrado" };

  const { reprocessTiendanubeWebhookEvent } = await import(
    "@/lib/tiendanube/inbox"
  );
  await reprocessTiendanubeWebhookEvent(row.id);

  await logAudit({
    userId: session.user.id,
    accion: "REPROCESS_TN_WEBHOOK",
    entidad: "IntegracionWebhookEvent",
    entidadId: eventId,
  });

  revalidatePath(`/admin/integraciones/tiendanube/${row.integracionId}`);
  revalidatePath("/admin/integraciones");
  revalidatePath("/admin/envios");
  return { success: true };
}

export async function reprocessMercadolibreWebhook(eventId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const row = await prisma.mercadolibreWebhookInbox.findFirst({
    where: {
      id: eventId,
      OR: [{ logisticaId }, { integracion: { cliente: clienteWhereLogistica(logisticaId) } }],
    },
    select: { id: true, integracionId: true },
  });
  if (!row?.integracionId) return { error: "Evento no encontrado" };

  const { reprocessMercadolibreWebhookInbox } = await import(
    "@/lib/mercadolibre/inbox"
  );
  await reprocessMercadolibreWebhookInbox(row.id);

  await logAudit({
    userId: session.user.id,
    accion: "REPROCESS_ML_WEBHOOK",
    entidad: "MercadolibreWebhookInbox",
    entidadId: eventId,
  });

  revalidatePath(`/admin/integraciones/mercadolibre/${row.integracionId}`);
  revalidatePath("/admin/integraciones");
  revalidatePath("/admin/envios");
  return { success: true };
}

export async function replayMercadolibreWebhooks(eventIds: string[]) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!eventIds.length) return { error: "Sin eventos" };

  const rows = await prisma.mercadolibreWebhookInbox.findMany({
    where: {
      id: { in: eventIds },
      OR: [{ logisticaId }, { integracion: { cliente: clienteWhereLogistica(logisticaId) } }],
    },
    select: { id: true, integracionId: true, receivedAt: true },
    orderBy: { receivedAt: "asc" },
  });

  if (rows.length !== eventIds.length) {
    return { error: "Uno o más eventos no encontrados o sin permiso" };
  }

  const { replayMercadolibreWebhookSequence } = await import(
    "@/lib/mercadolibre/inbox"
  );
  const results = await replayMercadolibreWebhookSequence(
    rows.map((r) => r.id),
  );

  await logAudit({
    userId: session.user.id,
    accion: "REPLAY_ML_WEBHOOKS",
    entidad: "MercadolibreWebhookInbox",
    detalle: eventIds.join(","),
  });

  const integracionId = rows[0]?.integracionId;
  if (integracionId) {
    revalidatePath(`/admin/integraciones/mercadolibre/${integracionId}`);
  }
  revalidatePath("/admin/integraciones");
  revalidatePath("/admin/envios");

  return { success: true, results };
}
