"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizeClienteKey } from "@/lib/import-spreadsheet";
import {
  VENTANA_DUPLICADOS_DIAS,
  detectarDuplicadosImport,
  limpiarPedido,
  problemaToLinea,
  type ImportProblema,
} from "@/lib/import-duplicados";
import { parseVentanaImport } from "@/lib/import-ventana";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
} from "@/lib/tenant";
import { clienteWhereComercial } from "@/lib/tenant-where";
import {
  extractPedidosFromImage,
  normalizeSpreadsheetWithAi,
  buildEnvioNotas,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { dateKeyAr, parseDatetimeLocalAsAr } from "@/lib/timezone-ar";
import { notifyChoferParadasAgregadas, notifyChoferParadasRemovidas } from "@/lib/push/notify-chofer";
import { reoptimizarRuta } from "@/app/admin/rutas/optimize-actions";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import { desasignarEnviosInTx } from "@/lib/asignacion/desasignar";
import { ensureChoferRuta } from "@/lib/asignacion/ruta-chofer";
import {
  ESTADOS_REPROGRAMABLES,
  agruparReprogramacion,
  choferAnteriorDeEnvio,
  etiquetaDiaCorta,
  fechaKeyParaDia,
  isDiaReprogramacion,
  type DiaReprogramacion,
} from "@/lib/asignacion/reprogramar";
import {
  diaPlanFrase,
  fechaKeyDePlan,
  isDiaPlan,
  type DiaPlan,
} from "@/lib/asignacion/dia-plan";
import type { EstadoEnvio } from "@/generated/prisma/client";

/** Optimiza en background: no bloquear respuesta de assign. */
function scheduleReoptimizarRuta(
  rutaId: string,
  opts: { logisticaId: string; userId: string },
) {
  after(() => {
    void reoptimizarRuta(rutaId, opts);
  });
}

/** Audit + revalidates secundarios fuera del path crítico. */
function scheduleAssignSideEffects(input: {
  userId: string;
  accion: string;
  entidad: string;
  entidadId: string;
  detalle: string;
  rutaId: string;
  envioId?: string;
}) {
  after(() => {
    void logAudit({
      userId: input.userId,
      accion: input.accion,
      entidad: input.entidad,
      entidadId: input.entidadId,
      detalle: input.detalle,
    });
    revalidatePath("/admin/rutas");
    revalidatePath(`/admin/rutas/${input.rutaId}`);
    revalidatePath("/admin/mapa");
    revalidatePath("/admin/inicio");
    revalidatePath("/chofer");
    if (input.envioId) {
      revalidatePath(`/admin/envios/${input.envioId}`);
    }
  });
}

const NO_AI_KEY_MSG =
  "No se pudo leer el archivo ahora. Probá de nuevo en un momento.";

function parseOptionalDate(value?: string | null) {
  return parseDatetimeLocalAsAr(value);
}

type CreateEnvioInput = {
  /** Omitir / ignorar si tipoOrigen = PARTICULAR (servidor asigna cliente interno). */
  clienteId?: string;
  tipoOrigen?: "CLIENTE" | "PARTICULAR";
  destinatario: string;
  telefono?: string;
  email?: string;
  documentoDestinatario?: string;
  direccion: string;
  notasEntrega?: string;
  ventanaDesde?: string;
  ventanaHasta?: string;
  lat?: number | null;
  lng?: number | null;
  zonaId?: string | null;
  precioServicio?: number | string;
  pagador?: "REMITENTE" | "DESTINATARIO";
  medioPagoPrevisto?: string;
  remitenteNombre?: string;
  remitenteTelefono?: string;
};

export async function createEnvio(input: CreateEnvioInput) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const tipoOrigen = input.tipoOrigen === "PARTICULAR" ? "PARTICULAR" : "CLIENTE";

  let clienteId: string;
  let particularData: {
    documentoDestinatario: string | null;
    precioServicio: number;
    pagador: "REMITENTE" | "DESTINATARIO";
    medioPagoPrevisto: string | null;
    remitenteNombre: string | null;
    remitenteTelefono: string | null;
    telefono: string;
    email: string | null;
    destinatario: string;
    direccion: string;
  } | null = null;

  if (tipoOrigen === "PARTICULAR") {
    const { validateParticularFields } = await import(
      "@/lib/particulares/domain"
    );
    const fields = validateParticularFields({
      destinatario: input.destinatario,
      telefono: input.telefono,
      direccion: input.direccion,
      email: input.email,
      documentoDestinatario: input.documentoDestinatario,
      precioServicio: input.precioServicio,
      pagador: input.pagador,
      medioPagoPrevisto: input.medioPagoPrevisto,
      remitenteNombre: input.remitenteNombre,
      remitenteTelefono: input.remitenteTelefono,
    });
    if ("error" in fields) return fields;

    const { getOrCreateClienteParticulares } = await import(
      "@/lib/particulares/cliente"
    );
    const clienteInterno = await getOrCreateClienteParticulares(logisticaId);
    clienteId = clienteInterno.id;
    particularData = {
      documentoDestinatario: fields.documentoDestinatario,
      precioServicio: fields.precioServicio,
      pagador: fields.pagador,
      medioPagoPrevisto: fields.medioPagoPrevisto,
      remitenteNombre: fields.remitenteNombre,
      remitenteTelefono: fields.remitenteTelefono,
      telefono: fields.telefono,
      email: fields.email,
      destinatario: fields.destinatario,
      direccion: fields.direccion,
    };
  } else {
    if (!input.clienteId || !input.destinatario.trim() || !input.direccion.trim()) {
      return { error: "Cliente, destinatario y dirección son obligatorios" };
    }
    const cliente = await prisma.cliente.findFirst({
      where: {
        id: input.clienteId,
        logisticaId,
        systemKey: null,
      },
    });
    if (!cliente) return { error: "Cliente no encontrado" };
    clienteId = cliente.id;
  }

  const destinatario =
    particularData?.destinatario ?? input.destinatario.trim();
  const direccion = particularData?.direccion ?? input.direccion.trim();
  const telefono =
    particularData?.telefono ?? (input.telefono?.trim() || null);
  const email = particularData?.email ?? (input.email?.trim() || null);

  const coords =
    input.lat != null && input.lng != null
      ? { lat: input.lat, lng: input.lng }
      : await geocodeAddress(direccion);

  const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
  const zona = await resolveZonaIdForNewEnvio({
    logisticaId,
    direccion,
    lat: coords?.lat,
    lng: coords?.lng,
    zonaIdManual: input.zonaId,
  });

  const envio = await prisma.envio.create({
    data: {
      clienteId,
      tipoOrigen,
      destinatario,
      telefono,
      email,
      direccion,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
      zonaId: zona.zonaId,
      zonaManual: zona.zonaManual,
      ...(particularData
        ? {
            documentoDestinatario: particularData.documentoDestinatario,
            precioServicio: particularData.precioServicio,
            pagador: particularData.pagador,
            medioPagoPrevisto: particularData.medioPagoPrevisto as
              | "EFECTIVO"
              | "TRANSFERENCIA"
              | "MERCADO_PAGO"
              | "TARJETA"
              | "OTRO"
              | null,
            estadoCobro: "PENDIENTE" as const,
            remitenteNombre: particularData.remitenteNombre,
            remitenteTelefono: particularData.remitenteTelefono,
          }
        : {}),
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle:
      tipoOrigen === "PARTICULAR"
        ? `Particular · ${envio.destinatario}`
        : envio.destinatario,
  });

  revalidatePath("/admin/envios");
  revalidatePath("/admin");
  backfillEnvioCoords([envio.id]);
  void import("@/lib/notifications/envio").then((m) =>
    m.notifyEnvioCreadoAsync(envio.id),
  );
  const { scheduleOnboardingReconcile } = await import(
    "@/lib/onboarding/reconcile"
  );
  scheduleOnboardingReconcile(logisticaId);
  return { success: true };
}

export type CsvEnvioRow = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  cliente?: string;
  ventana_desde?: string;
  ventana_hasta?: string;
  /** Nº de pedido / id externo (se guarda en externalId; sirve para duplicados). */
  pedido?: string;
  /** Nº de fila en la planilla (1 = encabezado). */
  fila?: number;
};

export type ImportEnviosCsvResult =
  | { error: string }
  | {
      success: true;
      created: number;
      createdIds: string[];
      duplicados: number;
      problemas: ImportProblema[];
      /** Legacy: "Fila N: motivo" */
      errors?: string[];
    };

type FilaResuelta = {
  idx: number;
  fila: number;
  row: CsvEnvioRow;
  clienteId: string;
  pedido: string | null;
  ventana: { desde: Date | null; hasta: Date | null };
  particular: null | {
    destinatario: string;
    telefono: string;
    email: string | null;
    direccion: string;
    precioServicio: number;
    pagador: "REMITENTE" | "DESTINATARIO";
  };
};

export async function importEnviosCsv(
  rows: CsvEnvioRow[],
  opts?: { defaultClienteId?: string },
): Promise<ImportEnviosCsvResult> {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!rows.length) {
    return { error: "No hay filas para importar" };
  }

  const clientes = await prisma.cliente.findMany({
    where: { logisticaId, systemKey: null },
  });
  const clienteMap = new Map(
    clientes
      .map((c) => [normalizeClienteKey(c.nombre), c.id] as const)
      .filter(([key]) => key.length > 0),
  );

  const defaultClienteId = opts?.defaultClienteId?.trim() || "";
  if (defaultClienteId) {
    const ok = clientes.some((c) => c.id === defaultClienteId);
    if (!ok) return { error: "Cliente seleccionado no válido" };
  }

  const problemas: ImportProblema[] = [];
  const problema = (
    fila: number,
    row: CsvEnvioRow,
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

  // 1) Validar y resolver cliente de cada fila
  let clienteParticularesId: string | null = null;
  const resueltas: FilaResuelta[] = [];
  const importAt = new Date();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const fila =
      typeof row.fila === "number" && Number.isFinite(row.fila) && row.fila > 0
        ? Math.floor(row.fila)
        : i + 2;
    const pedido = limpiarPedido(row.pedido) || null;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      problema(fila, row, "ERROR", "faltan destinatario o dirección");
      continue;
    }

    // "14:00" = hora AR del día de carga (antes se descartaba en silencio).
    const ventana = parseVentanaImport(row, importAt);
    if (!ventana.ok) {
      problema(fila, row, "ERROR", ventana.motivo);
      continue;
    }
    const ventanaFila = { desde: ventana.desde, hasta: ventana.hasta };

    const nombreCliente = row.cliente?.trim();
    const esParticularKey =
      !!nombreCliente &&
      (normalizeClienteKey(nombreCliente) === "particular" ||
        normalizeClienteKey(nombreCliente) === "particulares");

    if (esParticularKey) {
      const { validateParticularFields } = await import(
        "@/lib/particulares/domain"
      );
      const fields = validateParticularFields({
        destinatario: row.destinatario,
        telefono: row.telefono,
        direccion: row.direccion,
        email: row.email,
        precioServicio: (row as { precio?: string }).precio ?? "0",
        pagador: "DESTINATARIO",
      });
      if ("error" in fields) {
        // Precio puede faltar en CSV legacy → exigir precio columna
        problema(
          fila,
          row,
          "ERROR",
          `particular incompleto (${fields.error}). Columnas: precio, quien_paga…`,
        );
        continue;
      }
      if (!clienteParticularesId) {
        const { getOrCreateClienteParticulares } = await import(
          "@/lib/particulares/cliente"
        );
        clienteParticularesId = (
          await getOrCreateClienteParticulares(logisticaId)
        ).id;
      }
      resueltas.push({
        idx: i,
        fila,
        row,
        clienteId: clienteParticularesId,
        pedido,
        ventana: ventanaFila,
        particular: {
          destinatario: fields.destinatario,
          telefono: fields.telefono,
          email: fields.email,
          direccion: fields.direccion,
          precioServicio: fields.precioServicio,
          pagador: fields.pagador,
        },
      });
      continue;
    }

    let clienteId: string | undefined;
    if (nombreCliente) {
      clienteId =
        clienteMap.get(normalizeClienteKey(nombreCliente)) ||
        defaultClienteId ||
        undefined;
      if (!clienteId) {
        problema(
          fila,
          row,
          "ERROR",
          `cliente "${nombreCliente}" no existe — no se convierte a particular automáticamente`,
        );
        continue;
      }
    } else if (defaultClienteId) {
      clienteId = defaultClienteId;
    } else {
      problema(
        fila,
        row,
        "ERROR",
        "falta cliente (o usá PARTICULAR en la columna Cliente)",
      );
      continue;
    }

    resueltas.push({
      idx: i,
      fila,
      row,
      clienteId,
      pedido,
      ventana: ventanaFila,
      particular: null,
    });
  }

  // 2) Duplicados: dentro del archivo y contra envíos del mismo cliente
  const duplicadoPorIdx = new Map<number, string>();
  if (resueltas.length > 0) {
    const clienteIds = [...new Set(resueltas.map((r) => r.clienteId))];
    const pedidos = [
      ...new Set(resueltas.map((r) => r.pedido).filter((p): p is string => !!p)),
    ];
    const now = new Date();
    const desde = new Date(
      now.getTime() - VENTANA_DUPLICADOS_DIAS * 24 * 60 * 60 * 1000,
    );
    const existentes = await prisma.envio.findMany({
      where: {
        ...envioWhereLogistica(logisticaId),
        clienteId: { in: clienteIds },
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
      resueltas.map((r) => ({
        idx: r.idx,
        fila: r.fila,
        clienteId: r.clienteId,
        pedido: r.pedido,
        destinatario: r.particular?.destinatario ?? r.row.destinatario,
        direccion: r.particular?.direccion ?? r.row.direccion,
        telefono: r.particular?.telefono ?? r.row.telefono,
      })),
      existentes,
      now,
    );
    for (const r of resueltas) {
      const motivo = dups.get(r.idx);
      if (motivo) {
        duplicadoPorIdx.set(r.idx, motivo);
        problema(r.fila, r.row, "DUPLICADO", motivo);
      }
    }
  }

  // 3) Crear (geocode + barrio en background — no bloquea el import)
  const createdIds: string[] = [];
  for (const r of resueltas) {
    if (duplicadoPorIdx.has(r.idx)) continue;
    const { row } = r;

    if (r.particular) {
      const envioP = await prisma.envio.create({
        data: {
          clienteId: r.clienteId,
          tipoOrigen: "PARTICULAR",
          destinatario: r.particular.destinatario,
          telefono: r.particular.telefono,
          email: r.particular.email,
          direccion: r.particular.direccion,
          precioServicio: r.particular.precioServicio,
          pagador: r.particular.pagador,
          estadoCobro: "PENDIENTE",
          lat: null,
          lng: null,
          ventanaDesde: r.ventana.desde,
          ventanaHasta: r.ventana.hasta,
          externalId: r.pedido,
          origen: "CSV",
        },
        select: { id: true },
      });
      createdIds.push(envioP.id);
      continue;
    }

    const envio = await prisma.envio.create({
      data: {
        clienteId: r.clienteId,
        tipoOrigen: "CLIENTE",
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: null,
        lng: null,
        ventanaDesde: r.ventana.desde,
        ventanaHasta: r.ventana.hasta,
        externalId: r.pedido,
        origen: "CSV",
      },
      select: { id: true },
    });

    createdIds.push(envio.id);
  }

  const created = createdIds.length;
  backfillEnvioCoords(createdIds);

  problemas.sort((a, b) => a.fila - b.fila);
  const errores = problemas.filter((p) => p.tipo === "ERROR");
  const duplicados = problemas.length - errores.length;

  if (created > 0) {
    await logAudit({
      userId: session.user.id,
      accion: "IMPORTAR_CSV",
      entidad: "Envio",
      detalle: `${created} envío(s)${duplicados ? ` · ${duplicados} duplicado(s) omitidos` : ""}`,
    });
  }

  revalidatePath("/admin/envios");
  revalidatePath("/admin");

  {
    const { scheduleOnboardingReconcile, csvErrorFingerprint } = await import(
      "@/lib/onboarding/reconcile"
    );
    scheduleOnboardingReconcile(
      logisticaId,
      errores.length
        ? { csvErrorFingerprint: csvErrorFingerprint(errores.map(problemaToLinea)) }
        : undefined,
    );
  }

  // Aunque no se cree ninguno devolvemos el detalle: el diálogo lista las filas.
  return {
    success: true,
    created,
    createdIds,
    duplicados,
    problemas,
    errors: problemas.length ? problemas.map(problemaToLinea) : undefined,
  };
}

const MAX_UBICACION_IDS = 2000;

/**
 * Post-import: cuántos de los envíos recién creados siguen sin coordenadas
 * (el geocoding corre en segundo plano).
 */
export async function estadoUbicacionEnvios(envioIds: string[]) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const ids = [...new Set(envioIds ?? [])].slice(0, MAX_UBICACION_IDS);
  if (ids.length === 0) return { total: 0, sinUbicacion: 0 };

  const [total, sinUbicacion] = await Promise.all([
    prisma.envio.count({
      where: { id: { in: ids }, ...envioWhereLogistica(logisticaId) },
    }),
    prisma.envio.count({
      where: {
        id: { in: ids },
        ...envioWhereLogistica(logisticaId),
        OR: [{ lat: null }, { lng: null }],
      },
    }),
  ]);
  return { total, sinUbicacion };
}

export async function getClientesForSelect() {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  return prisma.cliente.findMany({
    where: { logisticaId, systemKey: null },
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true },
  });
}

export type ExtractedPedidoRow = ExtractedPedido;

export async function extractPedidosFromScreenshot(formData: FormData) {
  await requireAdminWriteAction();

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
      return {
        error: NO_AI_KEY_MSG,
      };
    }
    console.error("[extractPedidosFromScreenshot]", e);
    return { error: "No se pudo leer la captura. Probá otra imagen." };
  }
}

/** Interpreta CSV/Excel con columnas raras usando IA (OpenRouter). */
export async function normalizeSpreadsheetAi(rawText: string) {
  await requireAdminWriteAction();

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
        cliente: p.cliente,
      })),
    };
  } catch (e) {
    if (e instanceof Error && e.message === "NO_VISION_PROVIDER") {
      return { error: NO_AI_KEY_MSG };
    }
    console.error("[normalizeSpreadsheetAi]", e);
    return { error: "No se pudo leer el archivo. Revisá el formato y reintentá." };
  }
}

export async function importPedidosFromScreenshot(input: {
  clienteId: string;
  pedidos: ExtractedPedidoRow[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.clienteId) {
    return { error: "Seleccioná un cliente" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) {
    return { error: "Cliente no encontrado" };
  }

  if (!input.pedidos.length) {
    return { error: "No hay pedidos para importar" };
  }

  const errors: string[] = [];
  const createdIds: string[] = [];

  for (let i = 0; i < input.pedidos.length; i++) {
    const row = input.pedidos[i];
    const line = i + 1;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Pedido ${line}: faltan destinatario o dirección`);
      continue;
    }

    const envio = await prisma.envio.create({
      data: {
        clienteId: input.clienteId,
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: null,
        lng: null,
        notasEntrega: buildEnvioNotas(row) || null,
        origen: "CAPTURA",
      },
      select: { id: true },
    });

    createdIds.push(envio.id);
  }

  const created = createdIds.length;
  backfillEnvioCoords(createdIds);

  if (created > 0) {
    await logAudit({
      userId: session.user.id,
      accion: "IMPORTAR_SCREENSHOT",
      entidad: "Envio",
      detalle: `${created} envío(s) — ${cliente.nombre}`,
    });
  }

  revalidatePath("/admin/envios");
  revalidatePath("/admin");

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    success: true,
    created,
    errors: errors.length ? errors : undefined,
  };
}

const MAX_REPROGRAMAR = 300;

export type ReprogramarEnviosInput = {
  envioIds: string[];
  /** id de chofer o "ANTERIOR" (cada envío vuelve con el chofer de su ruta anterior) */
  choferId: string;
  /** Con "ANTERIOR": chofer para los envíos sin chofer anterior activo. */
  fallbackChoferId?: string | null;
  dia: DiaReprogramacion;
};

/**
 * Reprograma FALLIDO / REPROGRAMADO en lote: los suma a la ruta del chofer
 * para hoy o mañana (día calendario AR). Si no hay ruta, se crea PLANIFICADA.
 */
export async function reprogramarEnvios(input: ReprogramarEnviosInput) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envioIds = [...new Set(input.envioIds ?? [])].filter(Boolean);
  if (envioIds.length === 0) return { error: "Elegí al menos un envío" };
  if (envioIds.length > MAX_REPROGRAMAR) {
    return { error: `Máximo ${MAX_REPROGRAMAR} envíos por vez` };
  }
  if (!isDiaReprogramacion(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }
  if (!input.choferId) return { error: "Elegí un chofer" };

  const [envios, choferes] = await Promise.all([
    prisma.envio.findMany({
      where: {
        id: { in: envioIds },
        ...envioWhereLogistica(logisticaId),
        estado: { in: [...ESTADOS_REPROGRAMABLES] },
      },
      select: {
        id: true,
        destinatario: true,
        ruta: { select: { choferId: true } },
        rutaParadas: {
          orderBy: { assignedAt: "desc" },
          take: 1,
          select: { ruta: { select: { choferId: true } } },
        },
      },
    }),
    prisma.chofer.findMany({
      where: { ...choferWhereLogistica(logisticaId), activo: true },
      select: { id: true, user: { select: { nombre: true } } },
    }),
  ]);

  if (envios.length !== envioIds.length) {
    return {
      error:
        "Uno o más envíos ya no están Fallidos o Reprogramados. Actualizá la página y probá de nuevo.",
    };
  }

  const nombreChofer = new Map(choferes.map((c) => [c.id, c.user.nombre]));
  const agrupado = agruparReprogramacion(
    envios.map((e) => ({
      id: e.id,
      choferAnteriorId: choferAnteriorDeEnvio(e)?.id ?? null,
    })),
    { choferId: input.choferId, fallbackChoferId: input.fallbackChoferId },
    new Set(nombreChofer.keys()),
  );
  if (!agrupado.ok) return { error: agrupado.error };

  const fechaKey = fechaKeyParaDia(input.dia);
  const diaLabel =
    input.dia === "hoy" ? "hoy" : `mañana (${etiquetaDiaCorta(fechaKey)})`;

  const rutas = await prisma.$transaction(async (tx) => {
    const out: { rutaId: string; choferId: string; count: number }[] = [];

    for (const [choferId, ids] of agrupado.grupos) {
      const { rutaId, maxOrden, iniciada } = await ensureChoferRuta(tx, {
        choferId,
        logisticaId,
        fecha: fechaKey,
      });
      const estado =
        iniciada && input.dia === "hoy"
          ? ("EN_CAMINO" as const)
          : ("ASIGNADO" as const);
      const nombre = nombreChofer.get(choferId) ?? "chofer";

      await tx.eventoEnvio.createMany({
        data: ids.map((envioId) => ({
          envioId,
          estado: "REPROGRAMADO" as const,
          nota: `Reprogramado para ${diaLabel} → ${nombre}`,
        })),
      });

      for (let i = 0; i < ids.length; i++) {
        await tx.envio.update({
          where: { id: ids[i]! },
          // Ruta nueva: se olvida "reintentar más tarde" y el aviso de cercanía anterior.
          data: {
            estado,
            rutaId,
            orden: maxOrden + i + 1,
            postergadoAt: null,
            avisoProximoAt: null,
          },
        });
      }

      if (estado === "EN_CAMINO") {
        await tx.eventoEnvio.createMany({
          data: ids.map((envioId) => ({
            envioId,
            estado: "EN_CAMINO" as const,
            nota: "Salió a repartir · sumado a ruta en curso",
          })),
        });
      }

      out.push({ rutaId, choferId, count: ids.length });
    }
    return out;
  });

  after(() => {
    void logAudit({
      userId: session.user.id,
      accion: "REPROGRAMAR",
      entidad: "Envio",
      entidadId: envioIds.length === 1 ? envioIds[0] : undefined,
      detalle:
        envioIds.length === 1
          ? `${envios[0]!.destinatario} → ${rutas.map((r) => nombreChofer.get(r.choferId)).join(", ")} (${diaLabel})`
          : `${envioIds.length} envío(s) → ${rutas.map((r) => `${nombreChofer.get(r.choferId)} (${r.count})`).join(", ")} (${diaLabel})`,
    });
  });

  revalidatePath("/admin/envios");
  for (const id of envioIds) revalidatePath(`/admin/envios/${id}`);
  revalidatePath("/admin/rutas");
  for (const r of rutas) revalidatePath(`/admin/rutas/${r.rutaId}`);
  revalidatePath("/admin");
  revalidatePath("/admin/inicio");
  revalidatePath("/chofer");

  for (const r of rutas) {
    scheduleReoptimizarRuta(r.rutaId, {
      logisticaId,
      userId: session.user.id,
    });
    // El push dice "tu ruta de hoy": solo avisamos si es para hoy.
    if (input.dia === "hoy") notifyChoferParadasAgregadas(r.choferId, r.count);
  }

  return {
    success: true as const,
    count: envioIds.length,
    fecha: fechaKey,
    rutas: rutas.map((r) => ({
      rutaId: r.rutaId,
      choferId: r.choferId,
      choferNombre: nombreChofer.get(r.choferId) ?? "",
      count: r.count,
    })),
  };
}

/** Reprograma un FALLIDO y lo asigna a la ruta del chofer (hoy por defecto). */
export async function reprogramarEnvioFallidoAChofer(input: {
  envioId: string;
  choferId: string;
  dia?: DiaReprogramacion;
}) {
  if (!input.envioId || !input.choferId) {
    return { error: "Envío y chofer son obligatorios" };
  }
  const result = await reprogramarEnvios({
    envioIds: [input.envioId],
    choferId: input.choferId,
    dia: input.dia ?? "hoy",
  });
  if ("error" in result) return { error: result.error };
  return { success: true as const, rutaId: result.rutas[0]?.rutaId ?? null };
}

type AssignTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Día de planificación (hoy / mañana AR) ya resuelto para una acción. */
type PlanDia = {
  dia: DiaPlan;
  fechaKey: string;
  esHoy: boolean;
  /** "hoy" / "mañana (vie 5/12)" */
  frase: string;
};

function planDia(dia: DiaPlan | undefined): PlanDia {
  const d: DiaPlan = dia ?? "hoy";
  const now = new Date();
  return {
    dia: d,
    fechaKey: fechaKeyDePlan(d, now),
    esHoy: d === "hoy",
    frase: diaPlanFrase(d, now),
  };
}

/** Server action: `dia` llega del cliente, validarlo. */
function diaInvalido(dia: unknown) {
  return dia !== undefined && !isDiaPlan(dia);
}

function notaAsignado(nombre: string, plan: PlanDia) {
  return plan.esHoy
    ? `Asignado a ${nombre}`
    : `Asignado a ${nombre} para ${plan.frase}`;
}

/**
 * Ruta del chofer para el día (EN_CURSO o PLANIFICADA; si no hay, se crea
 * PLANIFICADA). Solo se pasa a EN_CAMINO si la ruta ya salió y es de hoy.
 */
async function ensureChoferRutaDia(
  tx: AssignTx,
  input: { choferId: string; logisticaId: string; fecha?: string },
) {
  const r = await ensureChoferRuta(tx, input);
  return { ...r, enCamino: r.iniciada && r.fechaKey === dateKeyAr() };
}

async function assignEnvioToChoferRuta(
  tx: AssignTx,
  input: {
    envioId: string;
    choferId: string;
    logisticaId: string;
    fecha?: string;
  },
) {
  const { rutaId, maxOrden, enCamino } = await ensureChoferRutaDia(tx, input);
  const estado = enCamino ? ("EN_CAMINO" as const) : ("ASIGNADO" as const);

  await tx.envio.update({
    where: { id: input.envioId },
    data: {
      estado,
      rutaId,
      orden: maxOrden + 1,
      postergadoAt: null,
      avisoProximoAt: null,
    },
  });

  if (estado === "EN_CAMINO") {
    await tx.eventoEnvio.create({
      data: {
        envioId: input.envioId,
        estado: "EN_CAMINO",
        nota: "Salió a repartir · sumado a ruta en curso",
      },
    });
  }

  return rutaId;
}

async function assignEnviosToChoferRuta(
  tx: AssignTx,
  input: {
    envioIds: string[];
    choferId: string;
    logisticaId: string;
    fecha?: string;
  },
) {
  const { rutaId, maxOrden, enCamino } = await ensureChoferRutaDia(tx, input);
  const estado = enCamino ? ("EN_CAMINO" as const) : ("ASIGNADO" as const);

  await Promise.all(
    input.envioIds.map(async (envioId, i) => {
      await tx.envio.update({
        where: { id: envioId },
        data: {
          estado,
          rutaId,
          orden: maxOrden + i + 1,
          postergadoAt: null,
          avisoProximoAt: null,
        },
      });
      if (estado === "EN_CAMINO") {
        await tx.eventoEnvio.create({
          data: {
            envioId,
            estado: "EN_CAMINO",
            nota: "Salió a repartir · sumado a ruta en curso",
          },
        });
      }
    }),
  );

  return rutaId;
}

export async function asignarEnviosAChofer(input: {
  choferId: string;
  envioIds: string[];
  /** Ruta de hoy (default) o de mañana (se crea PLANIFICADA). */
  dia?: DiaPlan;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.envioIds.length === 0) {
    return { error: "Elegí al menos un envío" };
  }
  if (diaInvalido(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }
  const plan = planDia(input.dia);

  const [chofer, envios] = await Promise.all([
    prisma.chofer.findFirst({
      where: {
        id: input.choferId,
        ...choferWhereLogistica(logisticaId),
        activo: true,
      },
      select: { id: true, user: { select: { nombre: true } } },
    }),
    prisma.envio.findMany({
      where: {
        id: { in: input.envioIds },
        ...envioWhereLogistica(logisticaId),
        estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
        rutaId: null,
      },
      select: { id: true },
    }),
  ]);

  if (!chofer) return { error: "Chofer no encontrado o inactivo" };
  if (envios.length !== input.envioIds.length) {
    return { error: "Uno o más envíos no están disponibles para asignar" };
  }

  const rutaId = await prisma.$transaction(async (tx) => {
    const assignedRutaId = await assignEnviosToChoferRuta(tx, {
      envioIds: input.envioIds,
      choferId: chofer.id,
      logisticaId,
      fecha: plan.fechaKey,
    });

    await tx.eventoEnvio.createMany({
      data: input.envioIds.map((envioId) => ({
        envioId,
        estado: "ASIGNADO" as const,
        nota: notaAsignado(chofer.user.nombre, plan),
      })),
    });

    return assignedRutaId;
  });

  // Solo lista actual: resto en after()
  revalidatePath("/admin/envios");
  scheduleReoptimizarRuta(rutaId, {
    logisticaId,
    userId: session.user.id,
  });
  scheduleAssignSideEffects({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Ruta",
    entidadId: rutaId,
    detalle: `${input.envioIds.length} envío(s) → ${chofer.user.nombre}${plan.esHoy ? "" : ` (${plan.frase})`}`,
    rutaId,
  });
  // El push dice "tu ruta de hoy": para mañana no se avisa desde acá.
  if (plan.esHoy) notifyChoferParadasAgregadas(chofer.id, input.envioIds.length);

  return {
    success: true,
    rutaId,
    count: input.envioIds.length,
    fecha: plan.fechaKey,
  };
}

export async function desasignarEnvios(input: { envioIds: string[] }) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (input.envioIds.length === 0) {
    return { error: "Elegí al menos un envío" };
  }

  try {
    const result = await prisma.$transaction((tx) =>
      desasignarEnviosInTx(tx, {
        envioIds: input.envioIds,
        logisticaId,
      }),
    );

    for (const [choferId, count] of result.affectedByChofer) {
      notifyChoferParadasRemovidas(choferId, count);
    }

    for (const rutaId of result.rutaIds) {
      scheduleReoptimizarRuta(rutaId, {
        logisticaId,
        userId: session.user.id,
      });
    }

    after(() => {
      void logAudit({
        userId: session.user.id,
        accion: "EDITAR",
        entidad: "Envio",
        entidadId: input.envioIds[0]!,
        detalle: `Desasignados ${result.count} envío(s)`,
      });
      revalidatePath("/admin/rutas");
      revalidatePath("/admin/mapa");
      revalidatePath("/admin/inicio");
      revalidatePath("/chofer");
    });

    revalidatePath("/admin/envios");
    return { success: true, count: result.count };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No se pudo desasignar",
    };
  }
}

export async function reasignarEnviosAChofer(input: {
  choferId: string;
  envioIds: string[];
  /** Ruta de hoy (default) o de mañana. */
  dia?: DiaPlan;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.envioIds.length === 0) {
    return { error: "Elegí al menos un envío y un chofer" };
  }
  if (diaInvalido(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }
  const plan = planDia(input.dia);

  const chofer = await prisma.chofer.findFirst({
    where: {
      id: input.choferId,
      ...choferWhereLogistica(logisticaId),
      activo: true,
    },
    select: { id: true, user: { select: { nombre: true } } },
  });
  if (!chofer) return { error: "Chofer no encontrado o inactivo" };

  const envios = await prisma.envio.findMany({
    where: {
      id: { in: input.envioIds },
      ...envioWhereLogistica(logisticaId),
      estado: { in: ["PENDIENTE", "REPROGRAMADO", "ASIGNADO"] },
    },
    select: {
      id: true,
      estado: true,
      rutaId: true,
      ruta: { select: { choferId: true, fecha: true } },
    },
  });

  if (envios.length !== input.envioIds.length) {
    return { error: "Uno o más envíos no están disponibles para reasignar" };
  }

  /** Ya está en la ruta de ese chofer para ese mismo día. */
  const enDestino = (e: (typeof envios)[number]) =>
    e.ruta?.choferId === chofer.id &&
    dateKeyAr(e.ruta.fecha) === plan.fechaKey;
  const yaEnChofer = envios.filter(enDestino);
  const aMover = envios.filter((e) => !enDestino(e));

  if (aMover.length === 0) {
    return { success: true, rutaId: null, count: yaEnChofer.length };
  }

  try {
    const { rutaId, removedByChofer, oldRutaIds } = await prisma.$transaction(
      async (tx) => {
        const asignados = aMover.filter((e) => e.estado === "ASIGNADO");
        let removedByChofer = new Map<string, number>();
        let oldRutaIds: string[] = [];

        if (asignados.length > 0) {
          const des = await desasignarEnviosInTx(tx, {
            envioIds: asignados.map((e) => e.id),
            logisticaId,
            nota: `Reasignado → ${chofer.user.nombre}`,
          });
          removedByChofer = des.affectedByChofer;
          oldRutaIds = des.rutaIds;
        }

        const assignedRutaId = await assignEnviosToChoferRuta(tx, {
          envioIds: aMover.map((e) => e.id),
          choferId: chofer.id,
          logisticaId,
          fecha: plan.fechaKey,
        });

        await tx.eventoEnvio.createMany({
          data: aMover.map((e) => ({
            envioId: e.id,
            estado: "ASIGNADO" as const,
            nota: notaAsignado(chofer.user.nombre, plan),
          })),
        });

        return {
          rutaId: assignedRutaId,
          removedByChofer,
          oldRutaIds,
        };
      },
    );

    for (const [prevChoferId, count] of removedByChofer) {
      if (prevChoferId !== chofer.id) {
        notifyChoferParadasRemovidas(prevChoferId, count);
      }
    }

    scheduleReoptimizarRuta(rutaId, {
      logisticaId,
      userId: session.user.id,
    });
    for (const oldId of oldRutaIds) {
      if (oldId !== rutaId) {
        scheduleReoptimizarRuta(oldId, {
          logisticaId,
          userId: session.user.id,
        });
      }
    }

    scheduleAssignSideEffects({
      userId: session.user.id,
      accion: "EDITAR",
      entidad: "Ruta",
      entidadId: rutaId,
      detalle: `Reasignados ${aMover.length} envío(s) → ${chofer.user.nombre}${plan.esHoy ? "" : ` (${plan.frase})`}`,
      rutaId,
    });
    if (plan.esHoy) notifyChoferParadasAgregadas(chofer.id, aMover.length);
    revalidatePath("/admin/envios");

    return { success: true, rutaId, count: aMover.length, fecha: plan.fechaKey };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No se pudo reasignar",
    };
  }
}

export async function updateEnvioEstado(input: {
  envioId: string;
  estado: EstadoEnvio;
  choferId?: string;
  nota?: string;
  /** Solo para ASIGNADO: ruta de hoy (default) o de mañana. */
  dia?: DiaPlan;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (diaInvalido(input.dia)) {
    return { error: "Elegí si es para hoy o mañana" };
  }

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(logisticaId) },
    include: {
      ruta: { select: { id: true, choferId: true, fecha: true } },
    },
  });
  if (!envio) return { error: "Envío no encontrado" };

  if (envio.estado === "ENTREGADO") {
    return { error: "No se puede cambiar un envío entregado" };
  }

  const nota = input.nota?.trim();
  const sameEstado = envio.estado === input.estado;

  if (input.estado === "ASIGNADO") {
    if (!input.choferId) {
      return { error: "Elegí un chofer para asignar" };
    }

    const chofer = await prisma.chofer.findFirst({
      where: {
        id: input.choferId,
        ...choferWhereLogistica(logisticaId),
        activo: true,
      },
      select: { id: true, user: { select: { nombre: true } } },
    });
    if (!chofer) return { error: "Chofer no encontrado o inactivo" };

    const plan = planDia(input.dia);
    const mismaRuta =
      envio.ruta?.choferId === chofer.id &&
      dateKeyAr(envio.ruta.fecha) === plan.fechaKey;

    if (sameEstado && mismaRuta) {
      return { success: true };
    }

    const rutaId = await prisma.$transaction(async (tx) => {
      if (envio.rutaId && !mismaRuta) {
        await tx.envio.update({
          where: { id: input.envioId },
          data: { rutaId: null, orden: null },
        });
      }

      const assignedRutaId = await assignEnvioToChoferRuta(tx, {
        envioId: input.envioId,
        choferId: chofer.id,
        logisticaId,
        fecha: plan.fechaKey,
      });

      await tx.eventoEnvio.create({
        data: {
          envioId: input.envioId,
          estado: "ASIGNADO",
          nota: nota || notaAsignado(chofer.user.nombre, plan),
        },
      });

      return assignedRutaId;
    });

    scheduleReoptimizarRuta(rutaId, {
      logisticaId,
      userId: session.user.id,
    });
    scheduleAssignSideEffects({
      userId: session.user.id,
      accion: "EDITAR",
      entidad: "Envio",
      entidadId: input.envioId,
      detalle: `ASIGNADO → ${chofer.user.nombre}${plan.esHoy ? "" : ` (${plan.frase})`}`,
      rutaId,
      envioId: input.envioId,
    });

    revalidatePath("/admin/envios");
    if (plan.esHoy) notifyChoferParadasAgregadas(chofer.id, 1);
    return { success: true, rutaId };
  }

  if (sameEstado) return { success: true };

  if (input.estado === "EN_CAMINO" && !envio.rutaId) {
    return { error: "Asigná un chofer antes de marcar en camino" };
  }

  const rutaIdAntes = envio.rutaId;

  await prisma.$transaction(async (tx) => {
    if (input.estado === "PENDIENTE") {
      if (envio.estado === "ASIGNADO") {
        await desasignarEnviosInTx(tx, {
          envioIds: [input.envioId],
          logisticaId,
          nota: nota || "Desasignado por operador",
        });
        return;
      }
      await tx.envio.update({
        where: { id: input.envioId },
        data: { estado: "PENDIENTE", rutaId: null, orden: null },
      });
      await tx.eventoEnvio.create({
        data: {
          envioId: input.envioId,
          estado: "PENDIENTE",
          nota: nota || "Actualizado por operador",
        },
      });
      return;
    }

    if (input.estado === "REPROGRAMADO") {
      await tx.envio.update({
        where: { id: input.envioId },
        data: {
          estado: "REPROGRAMADO",
          rutaId: null,
          orden: null,
        },
      });
      await tx.rutaParada.updateMany({
        where: { envioId: input.envioId, removedAt: null },
        data: { removedAt: new Date(), estado: "CANCELADA" },
      });
    } else {
      await tx.envio.update({
        where: { id: input.envioId },
        data: { estado: input.estado },
      });
    }

    await tx.eventoEnvio.create({
      data: {
        envioId: input.envioId,
        estado: input.estado,
        nota: nota || "Actualizado por operador",
      },
    });
  });

  if (
    input.estado === "PENDIENTE" &&
    envio.estado === "ASIGNADO" &&
    envio.ruta?.choferId
  ) {
    notifyChoferParadasRemovidas(envio.ruta.choferId, 1);
  }

  if (input.estado === "PENDIENTE" && rutaIdAntes) {
    scheduleReoptimizarRuta(rutaIdAntes, {
      logisticaId,
      userId: session.user.id,
    });
  }

  if (input.estado === "ENTREGADO") {
    const { syncTiendanubeEntregaAsync } = await import(
      "@/lib/tiendanube/sync-outbound"
    );
    syncTiendanubeEntregaAsync(input.envioId);
    const { notifyEnvioEntregadoAsync } = await import(
      "@/lib/notifications/envio"
    );
    notifyEnvioEntregadoAsync(input.envioId);
  }

  if (input.estado === "FALLIDO") {
    const { notifyEnvioFallidoAsync } = await import(
      "@/lib/notifications/envio"
    );
    notifyEnvioFallidoAsync(input.envioId, nota);
  }

  if (
    rutaIdAntes &&
    (input.estado === "ENTREGADO" || input.estado === "FALLIDO")
  ) {
    await maybeFinalizeRutaIfCompleta(rutaIdAntes);
  }

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Envio",
    entidadId: input.envioId,
    detalle: `${envio.estado} → ${input.estado}`,
  });

  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${input.envioId}`);
  revalidatePath("/admin/rutas");
  revalidatePath("/admin/mapa");
  revalidatePath("/admin/inicio");
  revalidatePath("/chofer");
  revalidatePath(`/seguimiento/${envio.codigo}`);
  return { success: true };
}
