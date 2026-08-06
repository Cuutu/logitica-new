"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminPanel, requireAdminWriteAction } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import {
  createLiquidacion,
  deleteLiquidacionBorradorInTx,
  previewLiquidacion,
  resolveSaldoDireccion,
  saldoDireccionLabel,
} from "@/lib/liquidaciones/calc";
import { createLiquidacionCliente, previewLiquidacionCliente } from "@/lib/liquidaciones/cliente-calc";
import { getClienteLiquidacionResumen } from "@/lib/liquidaciones/cliente-saldo";
import {
  saldoPendiente,
  totalACobrar,
} from "@/lib/liquidaciones/cliente-liquidacion-utils";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
} from "@/lib/tenant";
import { dateKeyAr } from "@/lib/timezone-ar";

function revalidateLiquidaciones() {
  revalidatePath("/admin/liquidaciones");
  revalidatePath("/admin/liquidaciones/choferes");
  revalidatePath("/admin/liquidaciones/clientes");
  revalidatePath("/admin/clientes");
}

export async function upsertTarifaChofer(input: {
  choferId: string;
  montoPorEntrega: number;
  montoPorColecta?: number;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.choferId || input.montoPorEntrega < 0) {
    return { error: "Datos inválidos" };
  }
  if (input.montoPorColecta != null && input.montoPorColecta < 0) {
    return { error: "Datos inválidos" };
  }

  const chofer = await prisma.chofer.findFirst({
    where: { id: input.choferId, ...choferWhereLogistica(logisticaId) },
  });
  if (!chofer) return { error: "Chofer no encontrado" };

  await prisma.tarifaChofer.upsert({
    where: { choferId: input.choferId },
    create: {
      choferId: input.choferId,
      montoPorEntrega: input.montoPorEntrega,
      montoPorColecta: input.montoPorColecta ?? null,
    },
    update: {
      montoPorEntrega: input.montoPorEntrega,
      montoPorColecta: input.montoPorColecta ?? null,
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "TARIFA_CHOFER",
    entidad: "Chofer",
    entidadId: input.choferId,
    detalle: `$${input.montoPorEntrega}/entrega · $${input.montoPorColecta ?? 0}/colecta`,
  });

  revalidateLiquidaciones();
  revalidatePath("/admin/choferes");
  return { success: true };
}

export async function generarLiquidacion(input: {
  choferId: string;
  periodoDesde: string;
  periodoHasta: string;
  notas?: string;
  colectas?: number;
  gastosExtras?: { titulo: string; monto: number }[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const desde = new Date(`${input.periodoDesde}T00:00:00`);
  const hasta = new Date(`${input.periodoHasta}T23:59:59.999`);

  if (desde > hasta) {
    return { error: "Período inválido" };
  }

  const colectas = Math.max(0, Math.floor(Number(input.colectas) || 0));

  const result = await createLiquidacion({
    choferId: input.choferId,
    periodoDesde: desde,
    periodoHasta: hasta,
    logisticaId,
    notas: input.notas,
    colectas,
    gastosExtras: input.gastosExtras,
  });

  if ("error" in result) return result;

  const dir = result.saldoDireccion;
  await logAudit({
    userId: session.user.id,
    accion: "GENERAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: result.liquidacionId,
    detalle: `saldo=$${result.saldoFinal} · ${dir}`,
  });

  revalidateLiquidaciones();
  revalidatePath("/admin/choferes");
  return { success: true, liquidacionId: result.liquidacionId };
}

export async function previewLiquidacionAction(input: {
  choferId: string;
  periodoDesde: string;
  periodoHasta: string;
  colectas?: number;
  gastosExtras?: { titulo: string; monto: number }[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const desde = new Date(`${input.periodoDesde}T00:00:00`);
  const hasta = new Date(`${input.periodoHasta}T23:59:59.999`);

  if (desde > hasta) {
    return { error: "Período inválido" };
  }

  const colectas = Math.max(0, Math.floor(Number(input.colectas) || 0));

  const preview = await previewLiquidacion({
    choferId: input.choferId,
    periodoDesde: desde,
    periodoHasta: hasta,
    logisticaId,
    colectas,
    gastosExtras: input.gastosExtras,
  });

  if ("error" in preview) return preview;

  return {
    success: true as const,
    preview: {
      ...preview,
      saldoLabel: saldoDireccionLabel(
        preview.saldoDireccion,
        Math.abs(preview.saldoFinal),
      ),
      periodoDesde: dateKeyAr(desde),
      periodoHasta: dateKeyAr(hasta),
      lineas: preview.lineas.map((l) => ({
        ...l,
        fecha: dateKeyAr(l.fecha),
      })),
      cobrosRetenidos: preview.cobrosRetenidos.map((c) => ({
        ...c,
        cobradoAt: dateKeyAr(c.cobradoAt),
      })),
    },
  };
}

export async function cerrarLiquidacion(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado !== "BORRADOR") {
    return { error: "Solo borradores se pueden cerrar" };
  }

  await prisma.liquidacion.update({
    where: { id: liquidacionId },
    data: { estado: "CERRADA", cerradaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CERRAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: liquidacionId,
  });

  revalidateLiquidaciones();
  return { success: true };
}

export async function marcarLiquidacionPagada(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado === "PAGADA") return { error: "Ya está pagada" };
  if (liq.estado === "BORRADOR") {
    return { error: "Cerrá la liquidación antes de marcar pagada" };
  }

  const saldo =
    liq.saldoFinal != null ? Number(liq.saldoFinal) : Number(liq.total);
  const dir = resolveSaldoDireccion(saldo);

  await prisma.liquidacion.update({
    where: { id: liquidacionId },
    data: { estado: "PAGADA", pagadaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion:
      dir === "COMPENSADA"
        ? "COMPENSAR_LIQUIDACION"
        : dir === "DEVOLVER_LOGISTICA"
          ? "COBRAR_DEVOLUCION_CHOFER"
          : "PAGAR_LIQUIDACION",
    entidad: "Liquidacion",
    entidadId: liquidacionId,
    detalle: saldoDireccionLabel(dir, Math.abs(saldo)),
  });

  revalidateLiquidaciones();
  return { success: true };
}

export async function eliminarLiquidacionBorrador(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacion.findFirst({
    where: { id: liquidacionId, chofer: choferWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado === "PAGADA") {
    return { error: "No se puede anular una liquidación ya pagada" };
  }
  if (liq.estado !== "BORRADOR" && liq.estado !== "CERRADA") {
    return { error: "Estado no anulable" };
  }

  await deleteLiquidacionBorradorInTx(liquidacionId, liq.choferId);

  await logAudit({
    userId: session.user.id,
    accion:
      liq.estado === "CERRADA"
        ? "ANULAR_LIQUIDACION"
        : "ELIMINAR_LIQUIDACION_BORRADOR",
    entidad: "Liquidacion",
    entidadId: liquidacionId,
    detalle: "Liberó rutas y cobros retenidos",
  });

  revalidateLiquidaciones();
  return { success: true };
}

export async function generarLiquidacionCliente(input: {
  clienteId: string;
  notas?: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const result = await createLiquidacionCliente({
    clienteId: input.clienteId,
    logisticaId,
    notas: input.notas,
  });

  if ("error" in result) return result;

  await logAudit({
    userId: session.user.id,
    accion: "GENERAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: result.liquidacionId,
    detalle: `$${result.total}`,
  });

  revalidateLiquidaciones();
  revalidatePath("/cliente/facturacion");
  return { success: true, liquidacionId: result.liquidacionId };
}

export async function previewLiquidacionClienteAction(input: {
  clienteId: string;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const preview = await previewLiquidacionCliente({
    clienteId: input.clienteId,
    logisticaId,
  });

  if ("error" in preview) return preview;

  return { success: true as const, preview };
}

export async function getClienteLiquidacionSaldoAction(clienteId: string) {
  const session = await requireAdminPanel();
  const logisticaId = session.user.logisticaId!;
  const resumen = await getClienteLiquidacionResumen(logisticaId, clienteId);
  if (!resumen) return { error: "Cliente no encontrado" };
  return { success: true as const, resumen };
}

export async function cerrarLiquidacionCliente(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacionCliente.findFirst({
    where: { id: liquidacionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado !== "BORRADOR") return { error: "Solo borradores se pueden cerrar" };

  await prisma.liquidacionCliente.update({
    where: { id: liquidacionId },
    data: { estado: "CERRADA", cerradaAt: new Date() },
  });

  await logAudit({
    userId: session.user.id,
    accion: "CERRAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: liquidacionId,
  });

  revalidateLiquidaciones();
  revalidatePath("/cliente/facturacion");
  return { success: true };
}

export async function registrarPagoLiquidacionCliente(input: {
  liquidacionId: string;
  monto: number;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!Number.isFinite(input.monto) || input.monto <= 0) {
    return { error: "Monto inválido" };
  }

  const liq = await prisma.liquidacionCliente.findFirst({
    where: { id: input.liquidacionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };
  if (liq.estado === "BORRADOR") {
    return { error: "La liquidación no está cerrada" };
  }

  const pendiente = saldoPendiente(liq);
  if (pendiente <= 0) return { error: "Ya está pagada" };
  if (input.monto > pendiente + 0.001) {
    return { error: `El monto supera el saldo pendiente (${pendiente})` };
  }

  const nuevoPagado = Number(liq.montoPagado) + input.monto;
  const quedaPendiente = totalACobrar(liq) - nuevoPagado;
  const pagada = quedaPendiente <= 0.001;

  await prisma.liquidacionCliente.update({
    where: { id: input.liquidacionId },
    data: {
      montoPagado: nuevoPagado,
      ...(pagada
        ? { estado: "PAGADA", pagadaAt: new Date() }
        : { estado: "CERRADA", pagadaAt: null }),
    },
  });

  await logAudit({
    userId: session.user.id,
    accion: "PAGAR_LIQUIDACION_CLIENTE",
    entidad: "LiquidacionCliente",
    entidadId: input.liquidacionId,
    detalle: `$${input.monto}${pagada ? " (total)" : " (parcial)"}`,
  });

  revalidateLiquidaciones();
  revalidatePath("/cliente/facturacion");
  return { success: true, pagada };
}

export async function marcarLiquidacionClientePagada(liquidacionId: string) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const liq = await prisma.liquidacionCliente.findFirst({
    where: { id: liquidacionId, cliente: clienteWhereLogistica(logisticaId) },
  });
  if (!liq) return { error: "No encontrada" };

  const pendiente = saldoPendiente(liq);
  if (pendiente <= 0) return { error: "Ya está pagada" };

  return registrarPagoLiquidacionCliente({
    liquidacionId,
    monto: pendiente,
  });
}

export async function upsertZona(input: {
  id?: string;
  nombre: string;
  matchKeys?: string;
  orden?: number;
  activo?: boolean;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const nombre = input.nombre.trim();
  if (!nombre) return { error: "Nombre obligatorio" };

  if (input.id) {
    const existing = await prisma.zona.findFirst({
      where: { id: input.id, logisticaId },
    });
    if (!existing) return { error: "Zona no encontrada" };
    await prisma.zona.update({
      where: { id: input.id },
      data: {
        nombre,
        matchKeys: input.matchKeys?.trim() ?? existing.matchKeys,
        orden: input.orden ?? existing.orden,
        activo: input.activo ?? existing.activo,
      },
    });
  } else {
    await prisma.zona.create({
      data: {
        logisticaId,
        nombre,
        matchKeys: input.matchKeys?.trim() ?? "",
        orden: input.orden ?? 100,
        activo: input.activo ?? true,
      },
    });
  }

  revalidateLiquidaciones();
  return { success: true };
}

export async function seedZonasAmba() {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const { ZONAS_AMBA_SEED, ZONAS_AMBA_LEGACY_NAMES } = await import(
    "@/lib/zonas/detect"
  );

  for (const z of ZONAS_AMBA_SEED) {
    await prisma.zona.upsert({
      where: {
        logisticaId_nombre: { logisticaId, nombre: z.nombre },
      },
      create: {
        logisticaId,
        nombre: z.nombre,
        matchKeys: z.matchKeys,
        orden: z.orden,
        activo: true,
      },
      update: {
        matchKeys: z.matchKeys,
        orden: z.orden,
        activo: true,
      },
    });
  }

  // Desactivar seed viejo (GBA Norte/Sur/Oeste, Tigre suelto) sin borrar envíos
  await prisma.zona.updateMany({
    where: {
      logisticaId,
      nombre: { in: [...ZONAS_AMBA_LEGACY_NAMES] },
    },
    data: { activo: false },
  });

  revalidateLiquidaciones();
  return { success: true };
}

export async function saveClienteZonaTarifas(input: {
  clienteId: string;
  tarifas: { zonaId: string; monto: number | null }[];
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  const cliente = await prisma.cliente.findFirst({
    where: { id: input.clienteId, ...clienteWhereLogistica(logisticaId) },
  });
  if (!cliente) return { error: "Cliente no encontrado" };

  for (const t of input.tarifas) {
    const zona = await prisma.zona.findFirst({
      where: { id: t.zonaId, logisticaId },
    });
    if (!zona) continue;

    if (t.monto == null || Number.isNaN(t.monto) || t.monto < 0) {
      await prisma.clienteZonaTarifa.deleteMany({
        where: { clienteId: input.clienteId, zonaId: t.zonaId },
      });
    } else {
      await prisma.clienteZonaTarifa.upsert({
        where: {
          clienteId_zonaId: {
            clienteId: input.clienteId,
            zonaId: t.zonaId,
          },
        },
        create: {
          clienteId: input.clienteId,
          zonaId: t.zonaId,
          monto: t.monto,
        },
        update: { monto: t.monto },
      });
    }
  }

  const setCount = input.tarifas.filter(
    (t) => t.monto != null && !Number.isNaN(t.monto) && t.monto >= 0,
  ).length;
  await logAudit({
    userId: session.user.id,
    logisticaId,
    accion: "TARIFAS_ZONA_CLIENTE",
    entidad: "Cliente",
    entidadId: input.clienteId,
    detalle: `${cliente.nombre}: ${setCount} zona(s) con tarifa / ${input.tarifas.length} cambio(s)`,
  });

  revalidateLiquidaciones();
  return { success: true };
}

export async function uploadCordonesMapa(formData: FormData) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elegí una imagen" };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { error: "La imagen no puede superar 10 MB" };
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      error:
        "Falta BLOB_READ_WRITE_TOKEN. Creá un Blob store en Vercel y agregá el token en .env",
    };
  }

  try {
    const { put } = await import("@vercel/blob");
    const blob = await put(
      `cordones/${logisticaId}/${Date.now()}-${file.name}`,
      file,
      {
        access: "public",
        token: process.env.BLOB_READ_WRITE_TOKEN,
      },
    );
    await prisma.logistica.update({
      where: { id: logisticaId },
      data: { cordonesMapaUrl: blob.url },
    });
    await logAudit({
      userId: session.user.id,
      logisticaId,
      accion: "SUBIR_MAPA_CORDONES",
      entidad: "Logistica",
      entidadId: logisticaId,
      detalle: blob.url,
    });
    revalidateLiquidaciones();
    return { url: blob.url };
  } catch {
    return { error: "Error al subir la imagen" };
  }
}

export async function analyzeCordonesFromImage(formData: FormData) {
  const session = await requireAdminWriteAction();
  void session;
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elegí una imagen" };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { error: "La imagen no puede superar 10 MB" };
  }

  const { visionProviderConfigured } = await import("@/lib/vision-extract");
  if (!visionProviderConfigured()) {
    return { error: "Falta configurar OPENROUTER_API_KEY (o OpenAI/Gemini)" };
  }

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const base64 = buf.toString("base64");
    const mimeType = file.type || "image/jpeg";
    const { extractCordonesFromImage } = await import(
      "@/lib/zonas/vision-import"
    );
    const cordones = await extractCordonesFromImage(base64, mimeType);
    return { cordones };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No se pudo leer la imagen",
    };
  }
}

export async function confirmCordonesImport(input: {
  cordones: {
    nombre: string;
    matchKeys: string;
    orden: number;
  }[];
  mapaUrl?: string | null;
  deactivateOthers?: boolean;
}) {
  const session = await requireAdminWriteAction();
  const logisticaId = session.user.logisticaId!;

  if (!input.cordones.length) return { error: "No hay cordones para guardar" };

  const savedIds: string[] = [];

  for (const [i, c] of input.cordones.entries()) {
    const nombre = c.nombre.trim();
    if (!nombre) continue;
    const orden = c.orden || (i + 1) * 10;
    const matchKeys = c.matchKeys.trim();

    const zona = await prisma.zona.upsert({
      where: {
        logisticaId_nombre: { logisticaId, nombre },
      },
      create: {
        logisticaId,
        nombre,
        matchKeys,
        orden,
        activo: true,
      },
      update: {
        matchKeys,
        orden,
        activo: true,
      },
    });
    savedIds.push(zona.id);
  }

  if (input.deactivateOthers && savedIds.length) {
    await prisma.zona.updateMany({
      where: {
        logisticaId,
        id: { notIn: savedIds },
      },
      data: { activo: false },
    });
  }

  if (input.mapaUrl) {
    await prisma.logistica.update({
      where: { id: logisticaId },
      data: { cordonesMapaUrl: input.mapaUrl },
    });
  }

  await logAudit({
    userId: session.user.id,
    logisticaId,
    accion: "IMPORTAR_CORDONES",
    entidad: "Zona",
    entidadId: logisticaId,
    detalle: `${savedIds.length} zona(s)${input.deactivateOthers ? " · otras desactivadas" : ""}`,
  });

  revalidateLiquidaciones();
  return { success: true, count: savedIds.length };
}
