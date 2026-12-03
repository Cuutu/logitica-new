"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizeClienteKey } from "@/lib/import-spreadsheet";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import { clienteWhereComercial } from "@/lib/tenant-where";
import {
  extractPedidosFromImage,
  normalizeSpreadsheetWithAi,
  buildEnvioNotas,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { notifyChoferParadasAgregadas, notifyChoferParadasRemovidas } from "@/lib/push/notify-chofer";
import { reoptimizarRuta } from "@/app/admin/rutas/optimize-actions";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import { desasignarEnviosInTx } from "@/lib/asignacion/desasignar";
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
};

export async function importEnviosCsv(
  rows: CsvEnvioRow[],
  opts?: { defaultClienteId?: string },
) {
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

  let defaultClienteId = opts?.defaultClienteId?.trim() || "";
  if (defaultClienteId) {
    const ok = clientes.some((c) => c.id === defaultClienteId);
    if (!ok) return { error: "Cliente seleccionado no válido" };
  }

  const errors: string[] = [];
  const createdIds: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 2;

    if (!row.destinatario?.trim() || !row.direccion?.trim()) {
      errors.push(`Fila ${line}: faltan destinatario o dirección`);
      continue;
    }

    const nombreCliente = row.cliente?.trim();
    let clienteId: string | undefined;

    const esParticularKey =
      !!nombreCliente &&
      (normalizeClienteKey(nombreCliente) === "particular" ||
        normalizeClienteKey(nombreCliente) === "particulares");

    if (esParticularKey) {
      const { getOrCreateClienteParticulares } = await import(
        "@/lib/particulares/cliente"
      );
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
        errors.push(
          `Fila ${line}: particular incompleto (${fields.error}). Columnas: precio, quien_paga…`,
        );
        continue;
      }
      const interno = await getOrCreateClienteParticulares(logisticaId);
      const envioP = await prisma.envio.create({
        data: {
          clienteId: interno.id,
          tipoOrigen: "PARTICULAR",
          destinatario: fields.destinatario,
          telefono: fields.telefono,
          email: fields.email,
          direccion: fields.direccion,
          precioServicio: fields.precioServicio,
          pagador: fields.pagador,
          estadoCobro: "PENDIENTE",
          lat: null,
          lng: null,
          ventanaDesde: parseOptionalDate(row.ventana_desde),
          ventanaHasta: parseOptionalDate(row.ventana_hasta),
          origen: "CSV",
        },
        select: { id: true },
      });
      createdIds.push(envioP.id);
      continue;
    }

    if (nombreCliente) {
      clienteId = clienteMap.get(normalizeClienteKey(nombreCliente));
      if (!clienteId && defaultClienteId) {
        clienteId = defaultClienteId;
      }
      if (!clienteId) {
        errors.push(
          `Fila ${line}: cliente "${nombreCliente}" no existe — no se convierte a particular automáticamente`,
        );
        continue;
      }
    } else if (defaultClienteId) {
      clienteId = defaultClienteId;
    } else {
      errors.push(
        `Fila ${line}: falta cliente (o usá PARTICULARen la columna Cliente)`,
      );
      continue;
    }

    // Geocode + enrich barrio en background — no bloquea el import
    const envio = await prisma.envio.create({
      data: {
        clienteId,
        tipoOrigen: "CLIENTE",
        destinatario: row.destinatario.trim(),
        telefono: row.telefono?.trim() || null,
        email: row.email?.trim() || null,
        direccion: row.direccion.trim(),
        lat: null,
        lng: null,
        ventanaDesde: parseOptionalDate(row.ventana_desde),
        ventanaHasta: parseOptionalDate(row.ventana_hasta),
        origen: "CSV",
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
      accion: "IMPORTAR_CSV",
      entidad: "Envio",
      detalle: `${created} envío(s)`,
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
      errors.length
        ? { csvErrorFingerprint: csvErrorFingerprint(errors) }
        : undefined,
    );
  }

  if (errors.length && created === 0) {
    return { error: errors.join("\n") };
  }

  return {
    success: true,
    created,
    errors: errors.length ? errors : undefined,
  };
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

export type EnviosFilters = {
  estado?: EstadoEnvio;
  clienteId?: string;
  fecha?: string;
  q?: string;
};

/** Reprograma un FALLIDO y lo asigna a la ruta de hoy del chofer. */
export async function reprogramarEnvioFallidoAChofer(input: {
  envioId: string;
  choferId: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.envioId || !input.choferId) {
    return { error: "Envío y chofer son obligatorios" };
  }

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(logisticaId) },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.estado !== "FALLIDO") {
    return { error: "Solo envíos fallidos se pueden reprogramar" };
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

  const result = await prisma.$transaction(async (tx) => {
    const { rutaId, maxOrden, iniciada } = await ensureChoferRutaHoy(tx, {
      choferId: chofer.id,
      logisticaId,
    });
    const estado = iniciada ? ("EN_CAMINO" as const) : ("ASIGNADO" as const);

    await tx.eventoEnvio.create({
      data: {
        envioId: input.envioId,
        estado: "REPROGRAMADO",
        nota: `Reprogramado → ${chofer.user.nombre}`,
      },
    });

    await tx.envio.update({
      where: { id: input.envioId },
      data: {
        estado,
        rutaId,
        orden: maxOrden + 1,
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

    return { rutaId };
  });

  await logAudit({
    userId: session.user.id,
    accion: "REPROGRAMAR",
    entidad: "Envio",
    entidadId: input.envioId,
    detalle: `${envio.destinatario} → ${chofer.user.nombre}`,
  });

  revalidatePath("/admin/envios");
  revalidatePath(`/admin/envios/${input.envioId}`);
  revalidatePath("/admin/rutas");
  revalidatePath(`/admin/rutas/${result.rutaId}`);
  revalidatePath("/admin");
  revalidatePath("/admin/inicio");
  revalidatePath("/chofer");
  scheduleReoptimizarRuta(result.rutaId, {
    logisticaId,
    userId: session.user.id,
  });
  notifyChoferParadasAgregadas(chofer.id, 1);

  return { success: true, rutaId: result.rutaId };
}

type AssignTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function ensureChoferRutaHoy(
  tx: AssignTx,
  input: { choferId: string; logisticaId: string },
) {
  const fechaHoy = new Date();
  fechaHoy.setHours(12, 0, 0, 0);

  const rutaInclude = {
    envios: { select: { orden: true, estado: true } },
  } as const;

  const baseWhere = {
    choferId: input.choferId,
    finishedAt: null,
    fecha: todayRange(),
    ...rutaWhereLogistica(input.logisticaId),
  };

  let ruta =
    (await tx.ruta.findFirst({
      where: { ...baseWhere, estado: "EN_CURSO" },
      include: rutaInclude,
      orderBy: { createdAt: "asc" },
    })) ??
    (await tx.ruta.findFirst({
      where: { ...baseWhere, estado: "PLANIFICADA" },
      include: rutaInclude,
      orderBy: { createdAt: "asc" },
    }));

  if (!ruta) {
    ruta = await tx.ruta.create({
      data: {
        choferId: input.choferId,
        fecha: fechaHoy,
        estado: "PLANIFICADA",
      },
      include: rutaInclude,
    });
  }

  const maxOrden = ruta.envios.reduce(
    (max, e) => Math.max(max, e.orden ?? 0),
    0,
  );

  const iniciada =
    ruta.startedAt != null ||
    ruta.envios.some(
      (e) =>
        e.estado === "EN_CAMINO" ||
        e.estado === "ENTREGADO" ||
        e.estado === "FALLIDO",
    );

  return { rutaId: ruta.id, maxOrden, iniciada };
}

async function assignEnvioToChoferRutaHoy(
  tx: AssignTx,
  input: {
    envioId: string;
    choferId: string;
    logisticaId: string;
  },
) {
  const { rutaId, maxOrden, iniciada } = await ensureChoferRutaHoy(tx, input);
  const estado = iniciada ? ("EN_CAMINO" as const) : ("ASIGNADO" as const);

  await tx.envio.update({
    where: { id: input.envioId },
    data: {
      estado,
      rutaId,
      orden: maxOrden + 1,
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

async function assignEnviosToChoferRutaHoy(
  tx: AssignTx,
  input: {
    envioIds: string[];
    choferId: string;
    logisticaId: string;
  },
) {
  const { rutaId, maxOrden, iniciada } = await ensureChoferRutaHoy(tx, input);
  const estado = iniciada ? ("EN_CAMINO" as const) : ("ASIGNADO" as const);

  await Promise.all(
    input.envioIds.map(async (envioId, i) => {
      await tx.envio.update({
        where: { id: envioId },
        data: {
          estado,
          rutaId,
          orden: maxOrden + i + 1,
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
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.envioIds.length === 0) {
    return { error: "Elegí al menos un envío" };
  }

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
    const assignedRutaId = await assignEnviosToChoferRutaHoy(tx, {
      envioIds: input.envioIds,
      choferId: chofer.id,
      logisticaId,
    });

    await tx.eventoEnvio.createMany({
      data: input.envioIds.map((envioId) => ({
        envioId,
        estado: "ASIGNADO" as const,
        nota: `Asignado a ${chofer.user.nombre}`,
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
    detalle: `${input.envioIds.length} envío(s) → ${chofer.user.nombre}`,
    rutaId,
  });
  notifyChoferParadasAgregadas(chofer.id, input.envioIds.length);

  return { success: true, rutaId, count: input.envioIds.length };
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
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.envioIds.length === 0) {
    return { error: "Elegí al menos un envío y un chofer" };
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
      ruta: { select: { choferId: true } },
    },
  });

  if (envios.length !== input.envioIds.length) {
    return { error: "Uno o más envíos no están disponibles para reasignar" };
  }

  const yaEnChofer = envios.filter((e) => e.ruta?.choferId === chofer.id);
  const aMover = envios.filter((e) => e.ruta?.choferId !== chofer.id);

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

        const assignedRutaId = await assignEnviosToChoferRutaHoy(tx, {
          envioIds: aMover.map((e) => e.id),
          choferId: chofer.id,
          logisticaId,
        });

        await tx.eventoEnvio.createMany({
          data: aMover.map((e) => ({
            envioId: e.id,
            estado: "ASIGNADO" as const,
            nota: `Asignado a ${chofer.user.nombre}`,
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
      detalle: `Reasignados ${aMover.length} envío(s) → ${chofer.user.nombre}`,
      rutaId,
    });
    notifyChoferParadasAgregadas(chofer.id, aMover.length);
    revalidatePath("/admin/envios");

    return { success: true, rutaId, count: aMover.length };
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
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(logisticaId) },
    include: {
      ruta: { select: { id: true, choferId: true } },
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

    if (
      sameEstado &&
      envio.ruta?.choferId === chofer.id
    ) {
      return { success: true };
    }

    const rutaId = await prisma.$transaction(async (tx) => {
      if (envio.rutaId && envio.ruta?.choferId !== chofer.id) {
        await tx.envio.update({
          where: { id: input.envioId },
          data: { rutaId: null, orden: null },
        });
      }

      const assignedRutaId = await assignEnvioToChoferRutaHoy(tx, {
        envioId: input.envioId,
        choferId: chofer.id,
        logisticaId,
      });

      await tx.eventoEnvio.create({
        data: {
          envioId: input.envioId,
          estado: "ASIGNADO",
          nota: nota || `Asignado a ${chofer.user.nombre}`,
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
      detalle: `ASIGNADO → ${chofer.user.nombre}`,
      rutaId,
      envioId: input.envioId,
    });

    revalidatePath("/admin/envios");
    notifyChoferParadasAgregadas(chofer.id, 1);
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
