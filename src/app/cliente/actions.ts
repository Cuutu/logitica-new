"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireCliente } from "@/lib/session";
import { renovarSesionTrasCambio } from "@/lib/auth-vigente";
import { guardarPasswordNueva } from "@/lib/password-change";
import { signPayload } from "@/lib/integraciones/crypto";
import {
  isTiendanubeConfigured,
  tiendanubeAuthorizeUrl,
} from "@/lib/tiendanube/config";
import {
  isMercadolibreConfigured,
  mercadolibreAuthorizeUrl,
} from "@/lib/mercadolibre/config";
import { syncTiendanubeRecentOrders } from "@/lib/tiendanube/ingest";
import { syncMercadolibreRecentOrders } from "@/lib/mercadolibre/ingest";
import { enviarPedidosALogistica } from "@/lib/integraciones/pedido-staging";
import {
  extractPedidosFromImage,
  normalizeSpreadsheetWithAi,
  buildEnvioNotas,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";
import type { SpreadsheetEnvioRow } from "@/lib/import-spreadsheet";
import {
  VENTANA_DUPLICADOS_DIAS,
  detectarDuplicadosImport,
  limpiarPedido,
  problemaToLinea,
  type ImportProblema,
} from "@/lib/import-duplicados";
import { parseVentanaImport } from "@/lib/import-ventana";
import { logAudit } from "@/lib/audit";
import {
  puedeCancelarEnvioCliente,
  puedeEditarEnvioCliente,
} from "@/lib/cliente-envio-detalle";
import {
  cambioUbicacion,
  normalizarEdicionEnvioCliente,
  textoGeocodificar,
  type EdicionEnvioClienteInput,
} from "@/lib/cliente-envio-edicion";

const NO_AI_KEY_MSG =
  "No se pudo leer el archivo ahora. Probá de nuevo en un momento.";

function parseOptionalDate(value?: string | null) {
  return parseDatetimeLocalAsAr(value);
}

type CreateEnvioClienteInput = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  notasEntrega?: string;
  ventanaDesde?: string;
  ventanaHasta?: string;
  lat?: number | null;
  lng?: number | null;
};

export async function createEnvioCliente(input: CreateEnvioClienteInput) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!input.destinatario.trim() || !input.direccion.trim()) {
    return { error: "Destinatario y dirección son obligatorios" };
  }

  const coords =
    input.lat != null && input.lng != null
      ? { lat: input.lat, lng: input.lng }
      : await geocodeAddress(input.direccion);

  const cliente = await prisma.cliente.findUnique({
    where: { id: clienteId },
    select: { logisticaId: true },
  });
  const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
  const zona = cliente
    ? await resolveZonaIdForNewEnvio({
        logisticaId: cliente.logisticaId,
        direccion: input.direccion.trim(),
        lat: coords?.lat,
        lng: coords?.lng,
      })
    : { zonaId: null, zonaManual: false };

  const envio = await prisma.envio.create({
    data: {
      clienteId,
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
      origen: "PORTAL",
      zonaId: zona.zonaId,
      zonaManual: zona.zonaManual,
    },
  });

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");
  backfillEnvioCoords([envio.id]);
  void import("@/lib/notifications/envio").then((m) => m.notifyEnvioCreadoAsync(envio.id));
  return { success: true, envioId: envio.id };
}

function revalidateEnvioCliente(envioId: string, codigo: string) {
  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath(`/cliente/envios/${envioId}`);
  revalidatePath(`/seguimiento/${codigo}`);
  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${envioId}`);
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");
}

/** Envío del cliente de la sesión (nunca de otra tienda) + datos para editar. */
async function findEnvioDelCliente(clienteId: string, envioId: string) {
  if (!envioId) return null;
  return prisma.envio.findFirst({
    where: { id: envioId, clienteId },
    select: {
      id: true,
      codigo: true,
      estado: true,
      rutaId: true,
      direccion: true,
      localidad: true,
      lat: true,
      lng: true,
      zonaId: true,
      zonaManual: true,
      origen: true,
      cliente: { select: { logisticaId: true } },
    },
  });
}

const ENVIO_YA_NO_EDITABLE =
  "El envío cambió mientras lo editabas (por ejemplo, ya lo asignaron a una ruta). Recargá la página.";

/**
 * Editar un envío propio mientras está PENDIENTE y sin ruta.
 * Si cambia la dirección o la localidad, se vuelve a geocodificar y se recalcula la zona.
 */
export async function updateEnvioPendienteCliente(input: EdicionEnvioClienteInput) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const existing = await findEnvioDelCliente(clienteId, input.id);
  if (!existing) return { error: "Envío no encontrado" };

  const permitido = puedeEditarEnvioCliente(existing);
  if (!permitido.ok) return { error: permitido.motivo };

  const parsed = normalizarEdicionEnvioCliente(input);
  if (!parsed.ok) return { error: parsed.error };
  const data = parsed.data;

  const ubicacionCambio = cambioUbicacion(existing, data);
  let ubicacion: {
    lat: number | null;
    lng: number | null;
    zonaId: string | null;
    zonaManual: boolean;
    barrio?: null;
  } = {
    lat: existing.lat,
    lng: existing.lng,
    zonaId: existing.zonaId,
    zonaManual: existing.zonaManual,
  };

  if (ubicacionCambio) {
    // Igual que la carga manual: coords de la sugerencia elegida o geocode.
    const coords =
      data.coords ??
      (await geocodeAddress(textoGeocodificar(data.direccion, data.localidad)));
    const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
    const zona = await resolveZonaIdForNewEnvio({
      logisticaId: existing.cliente.logisticaId,
      direccion: data.direccion,
      lat: coords?.lat,
      lng: coords?.lng,
    });
    ubicacion = {
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      zonaId: zona.zonaId,
      zonaManual: zona.zonaManual,
      // El barrio anterior ya no aplica; lo recalcula el backfill.
      barrio: null,
    };
  }

  // Condicional: si mientras tanto lo asignaron a una ruta, no se pisa.
  const res = await prisma.envio.updateMany({
    where: { id: existing.id, clienteId, estado: "PENDIENTE", rutaId: null },
    data: {
      destinatario: data.destinatario,
      telefono: data.telefono,
      email: data.email,
      direccion: data.direccion,
      localidad: data.localidad,
      notasEntrega: data.notasEntrega,
      ventanaDesde: data.ventanaDesde,
      ventanaHasta: data.ventanaHasta,
      // Ventana nueva → la alerta push al chofer se puede volver a disparar.
      ventanaAlertSentAt: null,
      ...ubicacion,
    },
  });
  if (res.count === 0) return { error: ENVIO_YA_NO_EDITABLE };

  await logAudit({
    userId: session.user.id,
    logisticaId: existing.cliente.logisticaId,
    accion: "EDITAR",
    entidad: "Envio",
    entidadId: existing.id,
    detalle: `Portal cliente: ${data.destinatario}`,
  }).catch((e) => console.error("[updateEnvioPendienteCliente:audit]", e));

  if (ubicacionCambio) backfillEnvioCoords([existing.id]);

  revalidateEnvioCliente(existing.id, existing.codigo);
  if (ubicacionCambio) revalidatePath("/admin/mapa");
  return { success: true as const };
}

/** Cancelar un envío propio mientras está PENDIENTE y sin ruta. */
export async function cancelarEnvioPendienteCliente(input: {
  id: string;
  motivo?: string;
}) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const existing = await findEnvioDelCliente(clienteId, input.id);
  if (!existing) return { error: "Envío no encontrado" };

  const permitido = puedeCancelarEnvioCliente(existing);
  if (!permitido.ok) return { error: permitido.motivo };

  const motivo = input.motivo?.trim().slice(0, 300) || null;
  const nota = motivo
    ? `Cancelado por la tienda: ${motivo}`
    : "Cancelado por la tienda";

  const cancelado = await prisma.$transaction(async (tx) => {
    const res = await tx.envio.updateMany({
      where: { id: existing.id, clienteId, estado: "PENDIENTE", rutaId: null },
      data: {
        estado: "CANCELADO",
        canceladoAt: new Date(),
        canceladoMotivo: motivo ?? "Cancelado por la tienda",
        canceladoOrigen: "PORTAL",
        orden: null,
      },
    });
    if (res.count === 0) return false;
    await tx.eventoEnvio.create({
      data: { envioId: existing.id, estado: "CANCELADO", nota },
    });
    return true;
  });
  if (!cancelado) return { error: ENVIO_YA_NO_EDITABLE };

  await logAudit({
    userId: session.user.id,
    logisticaId: existing.cliente.logisticaId,
    accion: "CANCELAR",
    entidad: "Envio",
    entidadId: existing.id,
    detalle: `Portal cliente: ${nota}`,
  }).catch((e) => console.error("[cancelarEnvioPendienteCliente:audit]", e));

  revalidateEnvioCliente(existing.id, existing.codigo);
  revalidatePath("/admin/mapa");
  return { success: true as const };
}

export async function getClienteDashboardStats(clienteId: string) {
  const groups = await prisma.envio.groupBy({
    by: ["estado"],
    where: { clienteId },
    _count: { _all: true },
  });

  const counts = {
    PENDIENTE: 0,
    ASIGNADO: 0,
    EN_CAMINO: 0,
    ENTREGADO: 0,
    FALLIDO: 0,
    REPROGRAMADO: 0,
    CANCELADO: 0,
    total: 0,
  };

  for (const g of groups) {
    counts[g.estado] = g._count._all;
    counts.total += g._count._all;
  }

  return counts;
}

export type ImportEnviosClienteResult =
  | { error: string }
  | {
      success: true;
      created: number;
      duplicados: number;
      problemas: ImportProblema[];
      /** Legacy: "Fila N: motivo" */
      errors?: string[];
    };

type FilaClienteValida = {
  idx: number;
  fila: number;
  row: SpreadsheetEnvioRow;
  pedido: string | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
};

/**
 * Importación desde el portal de la tienda. Mismo criterio que el admin:
 * duplicados contra lo ya cargado (y dentro del archivo) se omiten, y los
 * horarios "HH:MM" son hora AR del día de carga.
 */
export async function importEnviosClienteSpreadsheet(
  rows: SpreadsheetEnvioRow[],
): Promise<ImportEnviosClienteResult> {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!rows.length) return { error: "No hay filas para importar" };

  const now = new Date();
  const problemas: ImportProblema[] = [];
  const problema = (
    fila: number,
    row: SpreadsheetEnvioRow,
    tipo: ImportProblema["tipo"],
    motivo: string,
  ) =>
    problemas.push({
      fila,
      tipo,
      motivo,
      destinatario: row.destinatario?.trim() || undefined,
      direccion: row.direccion?.trim() || undefined,
      telefono: row.telefono?.trim() || undefined,
      pedido: row.pedido?.trim() || undefined,
    });

  // 1) Validar
  const validas: FilaClienteValida[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const fila =
      typeof row.fila === "number" && Number.isFinite(row.fila) && row.fila > 0
        ? Math.floor(row.fila)
        : i + 2;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      problema(fila, row, "ERROR", "faltan destinatario o dirección");
      continue;
    }
    const ventana = parseVentanaImport(row, now);
    if (!ventana.ok) {
      problema(fila, row, "ERROR", ventana.motivo);
      continue;
    }
    validas.push({
      idx: i,
      fila,
      row,
      pedido: limpiarPedido(row.pedido) || null,
      ventanaDesde: ventana.desde,
      ventanaHasta: ventana.hasta,
    });
  }

  // 2) Duplicados: dentro del archivo y contra los envíos de esta tienda
  const duplicados = new Set<number>();
  if (validas.length > 0) {
    const pedidos = [
      ...new Set(validas.map((v) => v.pedido).filter((p): p is string => !!p)),
    ];
    const desde = new Date(
      now.getTime() - VENTANA_DUPLICADOS_DIAS * 24 * 60 * 60 * 1000,
    );
    const existentes = await prisma.envio.findMany({
      where: {
        clienteId,
        estado: { not: "CANCELADO" },
        OR: [
          { createdAt: { gte: desde } },
          ...(pedidos.length ? [{ externalId: { in: pedidos } }] : []),
        ],
      },
      select: {
        clienteId: true,
        externalId: true,
        destinatario: true,
        direccion: true,
        telefono: true,
        createdAt: true,
        codigo: true,
      },
    });

    const dups = detectarDuplicadosImport(
      validas.map((v) => ({
        idx: v.idx,
        fila: v.fila,
        clienteId,
        pedido: v.pedido,
        destinatario: v.row.destinatario,
        direccion: v.row.direccion,
        telefono: v.row.telefono,
      })),
      existentes,
      now,
    );
    for (const v of validas) {
      const motivo = dups.get(v.idx);
      if (!motivo) continue;
      duplicados.add(v.idx);
      problema(v.fila, v.row, "DUPLICADO", motivo);
    }
  }

  // 3) Crear (geocode en segundo plano)
  const createdIds: string[] = [];
  for (const v of validas) {
    if (duplicados.has(v.idx)) continue;
    const { row } = v;
    const envio = await prisma.envio.create({
      data: {
        clienteId,
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: null,
        lng: null,
        ventanaDesde: v.ventanaDesde,
        ventanaHasta: v.ventanaHasta,
        externalId: v.pedido,
        origen: "PORTAL",
      },
      select: { id: true },
    });
    createdIds.push(envio.id);
  }

  const created = createdIds.length;
  backfillEnvioCoords(createdIds);

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");

  problemas.sort((a, b) => a.fila - b.fila);
  return {
    success: true,
    created,
    duplicados: duplicados.size,
    problemas,
    errors: problemas.length ? problemas.map(problemaToLinea) : undefined,
  };
}

const PORTAL_RETURN = "/cliente/integraciones";

export async function getClienteTiendanubeConnectUrl() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!isTiendanubeConfigured()) {
    return { error: "Integración Tiendanube no disponible — contactá al operador" };
  }

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: PORTAL_RETURN,
  });

  return { url: tiendanubeAuthorizeUrl(state) };
}

export async function getClienteMercadolibreConnectUrl() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!isMercadolibreConfigured()) {
    return { error: "Integración Mercado Libre no disponible — contactá al operador" };
  }

  const state = signPayload({
    clienteId,
    nonce: crypto.randomUUID(),
    returnTo: PORTAL_RETURN,
  });

  return { url: mercadolibreAuthorizeUrl(state) };
}

export async function syncClienteIntegracion(integracionId: string) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const integracion = await prisma.integracion.findFirst({
    where: { id: integracionId, clienteId, activa: true },
  });
  if (!integracion) return { error: "Integración no encontrada" };

  try {
    if (integracion.plataforma === "MERCADOLIBRE") {
      const results = await syncMercadolibreRecentOrders(integracionId);
      const created = results.filter((r) => r.status === "created").length;
      const updated = results.filter((r) => r.status === "updated").length;
      const skipped = results.filter((r) => r.status === "skipped").length;
      const skipReasons = results
        .filter(
          (r): r is Extract<typeof r, { status: "skipped" }> =>
            r.status === "skipped",
        )
        .map((r) => r.reason)
        .slice(0, 3);
      revalidatePath("/cliente");
      revalidatePath("/cliente/envios");
      revalidatePath("/cliente/integraciones");
      return {
        success: true,
        created: created + updated,
        skipped,
        total: results.length,
        skipReasons: skipReasons.length ? skipReasons : undefined,
      };
    }

    const summary = await syncTiendanubeRecentOrders(integracionId);
    revalidatePath("/cliente");
    revalidatePath("/cliente/envios");
    revalidatePath("/cliente/integraciones");
    const skipReasons = summary.outcomes
      .filter(
        (o) =>
          o.code.startsWith("IGNORED") ||
          o.code === "REQUIRES_ADDRESS_CORRECTION",
      )
      .map((o) => o.detail || o.code)
      .filter(Boolean)
      .slice(0, 3) as string[];
    return {
      success: true,
      created: summary.imported,
      skipped: summary.ignored + summary.requiresCorrection,
      total: summary.reviewed,
      skipReasons: skipReasons.length ? skipReasons : undefined,
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Sync falló",
    };
  }
}

/** Confirma pedidos de la bandeja → crea envíos para la logística. */
export async function enviarPedidosClienteALogistica(ids: string[]) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!Array.isArray(ids) || ids.length === 0) {
    return { error: "Seleccioná al menos un pedido" };
  }
  if (ids.length > 100) {
    return { error: "Máximo 100 pedidos por vez" };
  }

  const result = await enviarPedidosALogistica(clienteId, ids);

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/cliente/integraciones");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");

  if (result.created === 0 && result.skipped === 0) {
    return {
      error: result.errors[0] ?? "No se pudo enviar ningún pedido",
      ...result,
    };
  }

  return {
    success: true,
    created: result.created,
    skipped: result.skipped,
    errors: result.errors.length ? result.errors : undefined,
  };
}

export async function changeClientePassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await requireCliente();

  if (!input.currentPassword || input.newPassword.length < 6) {
    return { error: "Contraseña nueva mínimo 6 caracteres" };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });
  if (!user) return { error: "Usuario no encontrado" };

  const valid = await bcrypt.compare(input.currentPassword, user.password);
  if (!valid) return { error: "Contraseña actual incorrecta" };

  const hash = await bcrypt.hash(input.newPassword, 10);
  await prisma.$transaction((tx) =>
    guardarPasswordNueva(tx, { userId: user.id, hash }),
  );

  // El cambio cierra todas las sesiones, esta incluida: se vuelve a emitir
  // una para este navegador con la contraseña nueva.
  const sesionRenovada = await renovarSesionTrasCambio(
    user.email,
    input.newPassword,
  );

  return { success: true, sesionRenovada };
}

/** Email/teléfono de la empresa para avisos (no es el login sintético). */
export async function updateClienteContacto(input: {
  email: string;
  telefono: string;
  /** Qué contacto ve el comprador en el seguimiento y los mails. */
  mostrarWhatsapp?: boolean;
  mostrarTelefono?: boolean;
  mostrarEmail?: boolean;
}) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const email = input.email.trim();
  const telefono = input.telefono.trim();

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Email inválido" };
  }

  await prisma.cliente.update({
    where: { id: clienteId },
    data: {
      email: email || null,
      telefono: telefono || null,
      // Sin el dato no se puede mostrar: se apaga para no prender algo
      // vacío cuando la tienda lo cargue más adelante.
      seguimientoMostrarWhatsapp: Boolean(telefono && input.mostrarWhatsapp),
      seguimientoMostrarTelefono: Boolean(telefono && input.mostrarTelefono),
      seguimientoMostrarEmail: Boolean(email && input.mostrarEmail),
    },
  });

  revalidatePath("/cliente/cuenta");
  return { success: true };
}

const LOGO_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

/** Sube logo de la tienda (foto de perfil) a Blob. */
export async function uploadClienteLogo(formData: FormData) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elegí una imagen (JPG, PNG o WEBP)" };
  }

  if (!LOGO_TYPES.has(file.type)) {
    return { error: "Formato no soportado. Usá JPG, PNG o WEBP" };
  }

  if (file.size > 2 * 1024 * 1024) {
    return { error: "La imagen no puede superar 2 MB" };
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      error:
        "Falta BLOB_READ_WRITE_TOKEN. Creá un Blob store en Vercel y agregá el token en .env",
    };
  }

  try {
    const { put } = await import("@vercel/blob");
    const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(0, 80);
    const blob = await put(
      `clientes/${clienteId}/logo-${Date.now()}-${safeName}`,
      file,
      {
        access: "public",
        token: process.env.BLOB_READ_WRITE_TOKEN,
      },
    );

    await prisma.cliente.update({
      where: { id: clienteId },
      data: { logoUrl: blob.url },
    });

    revalidatePath("/cliente/cuenta");
    revalidatePath("/admin/inicio");
    return { success: true as const, url: blob.url };
  } catch (e) {
    console.error("[uploadClienteLogo]", e);
    return { error: "Error al subir la imagen. Probá de nuevo." };
  }
}

export async function removeClienteLogo() {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  await prisma.cliente.update({
    where: { id: clienteId },
    data: { logoUrl: null },
  });

  revalidatePath("/cliente/cuenta");
  revalidatePath("/admin/inicio");
  return { success: true as const };
}

export async function extractPedidosClienteScreenshot(formData: FormData) {
  await requireCliente();

  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return { error: "Subí una imagen (PNG, JPG o WEBP)" };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const pedidos = await extractPedidosFromImage(
      buffer,
      file.type || "image/png",
    );

    if (!pedidos.length) {
      return { error: "No se detectaron pedidos en la imagen" };
    }

    return { success: true as const, pedidos };
  } catch (e) {
    if (e instanceof Error && e.message === "NO_VISION_PROVIDER") {
      return { error: NO_AI_KEY_MSG };
    }
    console.error("[extractPedidosClienteScreenshot]", e);
    return { error: "No se pudo leer la captura. Probá otra imagen." };
  }
}

/** Interpreta CSV/Excel con columnas raras usando IA (OpenRouter). */
export async function normalizeSpreadsheetClienteAi(rawText: string) {
  await requireCliente();

  if (!rawText?.trim()) {
    return { error: "No hay contenido para analizar" };
  }

  try {
    const pedidos = await normalizeSpreadsheetWithAi(rawText);
    if (!pedidos.length) {
      return { error: "No se encontraron pedidos en el archivo" };
    }
    return {
      success: true as const,
      rows: pedidos.map((p) => ({
        destinatario: p.destinatario,
        telefono: p.telefono,
        email: p.email,
        direccion: p.direccion,
      })),
    };
  } catch (e) {
    if (e instanceof Error && e.message === "NO_VISION_PROVIDER") {
      return { error: NO_AI_KEY_MSG };
    }
    console.error("[normalizeSpreadsheetClienteAi]", e);
    return { error: "No se pudo leer el archivo. Revisá el formato y reintentá." };
  }
}

export async function importPedidosClienteScreenshot(
  pedidos: ExtractedPedido[],
) {
  const session = await requireCliente();
  const clienteId = session.user.clienteId!;

  if (!pedidos.length) return { error: "No hay pedidos para importar" };

  const errors: string[] = [];
  const createdIds: string[] = [];

  for (let i = 0; i < pedidos.length; i++) {
    const row = pedidos[i];
    const line = i + 1;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Pedido ${line}: faltan destinatario o dirección`);
      continue;
    }

    const envio = await prisma.envio.create({
      data: {
        clienteId,
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: null,
        lng: null,
        notasEntrega: buildEnvioNotas(row) || null,
        origen: "PORTAL",
      },
      select: { id: true },
    });

    createdIds.push(envio.id);
  }

  const created = createdIds.length;
  backfillEnvioCoords(createdIds);

  revalidatePath("/cliente");
  revalidatePath("/cliente/envios");
  revalidatePath("/admin/envios");
  revalidatePath("/admin/inicio");
  revalidatePath("/admin");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    created,
    errors: errors.length ? errors : undefined,
  };
}
