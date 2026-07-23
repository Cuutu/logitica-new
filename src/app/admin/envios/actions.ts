"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import {
  extractPedidosFromImage,
  normalizeSpreadsheetWithAi,
  buildEnvioNotas,
  type ExtractedPedido,
} from "@/lib/vision-extract";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { parseDatetimeLocalAsAr } from "@/lib/timezone-ar";
import { todayRange } from "@/lib/rutas/chofer-dia";
import { notifyChoferParadasAgregadas } from "@/lib/push/notify-chofer";
import { reoptimizarRuta } from "@/app/admin/rutas/optimize-actions";
import type { EstadoEnvio } from "@/generated/prisma/client";

const NO_AI_KEY_MSG =
  "No se pudo leer el archivo ahora. Probá de nuevo en un momento.";

function parseOptionalDate(value?: string | null) {
  return parseDatetimeLocalAsAr(value);
}

type CreateEnvioInput = {
  clienteId: string;
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  notasEntrega?: string;
  ventanaDesde?: string;
  ventanaHasta?: string;
  lat?: number | null;
  lng?: number | null;
  zonaId?: string | null;
};

export async function createEnvio(input: CreateEnvioInput) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.clienteId || !input.destinatario.trim() || !input.direccion.trim()) {
    return { error: "Cliente, destinatario y dirección son obligatorios" };
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  const coords =
    input.lat != null && input.lng != null
      ? { lat: input.lat, lng: input.lng }
      : await geocodeAddress(input.direccion);

  const { resolveZonaIdForNewEnvio } = await import("@/lib/zonas/assign");
  const zona = await resolveZonaIdForNewEnvio({
    logisticaId,
    direccion: input.direccion.trim(),
    lat: coords?.lat,
    lng: coords?.lng,
    zonaIdManual: input.zonaId,
  });

  const envio = await prisma.envio.create({
    data: {
      clienteId: input.clienteId,
      destinatario: input.destinatario.trim(),
      telefono: input.telefono?.trim() || null,
      email: input.email?.trim() || null,
      direccion: input.direccion.trim(),
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      notasEntrega: input.notasEntrega?.trim() || null,
      ventanaDesde: parseOptionalDate(input.ventanaDesde),
      ventanaHasta: parseOptionalDate(input.ventanaHasta),
      zonaId: zona.zonaId,
      zonaManual: zona.zonaManual,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CREAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: envio.destinatario,
  });

  revalidatePath("/admin/envios");
  revalidatePath("/admin");
  backfillEnvioCoords([envio.id]);
  void import("@/lib/notifications/envio").then((m) => m.notifyEnvioCreadoAsync(envio.id));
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
    where: clienteWhereLogistica(logisticaId),
  });
  const clienteMap = new Map(
    clientes.map((c) => [c.nombre.toLowerCase().trim(), c.id]),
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
    if (nombreCliente) {
      clienteId = clienteMap.get(nombreCliente.toLowerCase());
      if (!clienteId) {
        errors.push(`Fila ${line}: cliente "${nombreCliente}" no existe`);
        continue;
      }
    } else if (defaultClienteId) {
      clienteId = defaultClienteId;
    } else {
      errors.push(
        `Fila ${line}: falta cliente (elegí uno en el diálogo o agregá la columna)`,
      );
      continue;
    }

    // Geocode + enrich barrio en background — no bloquea el import
    const envio = await prisma.envio.create({
      data: {
        clienteId,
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
    where: clienteWhereLogistica(logisticaId),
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
      return { error: "La IA no encontró pedidos en el archivo" };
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

  const fechaHoy = new Date();
  fechaHoy.setHours(12, 0, 0, 0);

  const result = await prisma.$transaction(async (tx) => {
    let ruta = await tx.ruta.findFirst({
      where: {
        choferId: chofer.id,
        estado: "EN_CURSO",
        fecha: todayRange(),
        ...rutaWhereLogistica(logisticaId),
      },
      include: { envios: { select: { orden: true } } },
      orderBy: { createdAt: "asc" },
    });

    if (!ruta) {
      ruta = await tx.ruta.create({
        data: {
          choferId: chofer.id,
          fecha: fechaHoy,
        },
        include: { envios: { select: { orden: true } } },
      });
    }

    const maxOrden = ruta.envios.reduce(
      (max, e) => Math.max(max, e.orden ?? 0),
      0,
    );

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
        estado: "ASIGNADO",
        rutaId: ruta.id,
        orden: maxOrden + 1,
      },
    });

    return { rutaId: ruta.id };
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
  await reoptimizarRuta(result.rutaId, {
    logisticaId,
    userId: session.user.id,
  });
  notifyChoferParadasAgregadas(chofer.id, 1);

  return { success: true, rutaId: result.rutaId };
}

async function assignEnvioToChoferRutaHoy(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  input: {
    envioId: string;
    choferId: string;
    logisticaId: string;
  },
) {
  const fechaHoy = new Date();
  fechaHoy.setHours(12, 0, 0, 0);

  let ruta = await tx.ruta.findFirst({
    where: {
      choferId: input.choferId,
      estado: "EN_CURSO",
      fecha: todayRange(),
      ...rutaWhereLogistica(input.logisticaId),
    },
    include: { envios: { select: { orden: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (!ruta) {
    ruta = await tx.ruta.create({
      data: {
        choferId: input.choferId,
        fecha: fechaHoy,
      },
      include: { envios: { select: { orden: true } } },
    });
  }

  const maxOrden = ruta.envios.reduce(
    (max, e) => Math.max(max, e.orden ?? 0),
    0,
  );

  await tx.envio.update({
    where: { id: input.envioId },
    data: {
      estado: "ASIGNADO",
      rutaId: ruta.id,
      orden: maxOrden + 1,
    },
  });

  return ruta.id;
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
      estado: "PENDIENTE",
      rutaId: null,
    },
    select: { id: true },
  });

  if (envios.length !== input.envioIds.length) {
    return { error: "Uno o más envíos no están disponibles para asignar" };
  }

  const rutaId = await prisma.$transaction(async (tx) => {
    let assignedRutaId = "";

    for (const envioId of input.envioIds) {
      assignedRutaId = await assignEnvioToChoferRutaHoy(tx, {
        envioId,
        choferId: chofer.id,
        logisticaId,
      });

      await tx.eventoEnvio.create({
        data: {
          envioId,
          estado: "ASIGNADO",
          nota: `Asignado a ${chofer.user.nombre}`,
        },
      });
    }

    return assignedRutaId;
  });

  await reoptimizarRuta(rutaId, {
    logisticaId,
    userId: session.user.id,
  });

  await logAudit({
    userId: session.user.id,
    accion: "EDITAR",
    entidad: "Ruta",
    entidadId: rutaId,
    detalle: `${input.envioIds.length} envío(s) → ${chofer.user.nombre}`,
  });

  revalidatePath("/admin/envios");
  revalidatePath("/admin/rutas");
  revalidatePath(`/admin/rutas/${rutaId}`);
  revalidatePath("/admin/mapa");
  revalidatePath("/admin/inicio");
  revalidatePath("/chofer");
  notifyChoferParadasAgregadas(chofer.id, input.envioIds.length);

  return { success: true, rutaId, count: input.envioIds.length };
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

    await logAudit({
      userId: session.user.id,
      accion: "EDITAR",
      entidad: "Envio",
      entidadId: input.envioId,
      detalle: `ASIGNADO → ${chofer.user.nombre}`,
    });

    await reoptimizarRuta(rutaId, {
      logisticaId,
      userId: session.user.id,
    });

    revalidatePath("/admin/envios");
    revalidatePath(`/admin/envios/${input.envioId}`);
    revalidatePath("/admin/rutas");
    revalidatePath(`/admin/rutas/${rutaId}`);
    revalidatePath("/admin/mapa");
    revalidatePath("/admin/inicio");
    revalidatePath("/chofer");
    notifyChoferParadasAgregadas(chofer.id, 1);
    return { success: true, rutaId };
  }

  if (sameEstado) return { success: true };

  if (input.estado === "EN_CAMINO" && !envio.rutaId) {
    return { error: "Asigná un chofer antes de marcar en camino" };
  }

  await prisma.$transaction(async (tx) => {
    if (input.estado === "PENDIENTE") {
      await tx.envio.update({
        where: { id: input.envioId },
        data: { estado: "PENDIENTE", rutaId: null, orden: null },
      });
    } else if (input.estado === "REPROGRAMADO") {
      await tx.envio.update({
        where: { id: input.envioId },
        data: {
          estado: "REPROGRAMADO",
          rutaId: null,
          orden: null,
        },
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
