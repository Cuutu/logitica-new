import "server-only";

import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import {
  canTransitionEstadoCobro,
  normalizePrecioServicio,
  resolveTenedorFondos,
  type EstadoCobroEnvioValue,
  type MedioPagoEnvioValue,
} from "@/lib/particulares/domain";
import type {
  MedioPagoEnvio,
  EstadoCobroEnvio,
  TenedorFondosCobro,
} from "@/generated/prisma/client";
import { envioWhereLogistica } from "@/lib/tenant";

const MEDIOS: MedioPagoEnvioValue[] = [
  "EFECTIVO",
  "TRANSFERENCIA",
  "MERCADO_PAGO",
  "TARJETA",
  "OTRO",
];

function parseMedio(raw: string | null | undefined): MedioPagoEnvioValue | null {
  if (!raw) return null;
  return MEDIOS.includes(raw as MedioPagoEnvioValue)
    ? (raw as MedioPagoEnvioValue)
    : null;
}

export type RegistrarCobroInput = {
  envioId: string;
  logisticaId: string;
  actorUserId: string;
  actorChoferId?: string | null;
  importe: unknown;
  medioPago: string;
  /**
   * Quién quedó con los fondos. Obligatorio si cobra el chofer.
   * LOGISTICA | CHOFER
   */
  tenedorFondos?: string | null;
  observacion?: string | null;
  comprobanteUrl?: string | null;
  cobradoAt?: Date;
  /** Idempotency key from client (optional). */
  idempotencyKey?: string | null;
};

export async function registrarCobroEnvio(input: RegistrarCobroInput) {
  const importe = normalizePrecioServicio(input.importe);
  if (!importe.ok) return { error: importe.error };
  const medio = parseMedio(input.medioPago);
  if (!medio) return { error: "Medio de pago inválido" };

  const cobradoPorChofer = !!input.actorChoferId;
  const tenedor = resolveTenedorFondos({
    medioPago: medio,
    cobradoPorChofer,
    tenedorFondos: input.tenedorFondos,
  });
  if (!tenedor.ok) return { error: tenedor.error };

  const envio = await prisma.envio.findFirst({
    where: {
      id: input.envioId,
      ...envioWhereLogistica(input.logisticaId),
    },
    select: {
      id: true,
      tipoOrigen: true,
      estadoCobro: true,
      precioServicio: true,
      pagador: true,
    },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.tipoOrigen !== "PARTICULAR") {
    return { error: "Solo aplica a envíos particulares" };
  }

  const from = (envio.estadoCobro ?? "PENDIENTE") as EstadoCobroEnvioValue;
  if (!canTransitionEstadoCobro(from, "COBRADO")) {
    return { error: `No se puede cobrar desde estado ${from}` };
  }

  if (input.idempotencyKey) {
    const existing = await prisma.envioCobro.findFirst({
      where: {
        envioId: envio.id,
        accion: "COBRAR",
        observacion: { startsWith: `idem:${input.idempotencyKey}` },
      },
      select: { id: true },
    });
    if (existing) {
      return { success: true as const, cobroId: existing.id, duplicate: true };
    }
  }

  const requiereRendicion = tenedor.value === "CHOFER";
  const cobradoAt = input.cobradoAt ?? new Date();
  // Legacy key: solo si retenido por chofer (compat índices viejos)
  const rendicionKey = requiereRendicion
    ? `retenido:${envio.id}:${cobradoAt.getTime()}`
    : null;

  const cobro = await prisma.$transaction(async (tx) => {
    const row = await tx.envioCobro.create({
      data: {
        envioId: envio.id,
        logisticaId: input.logisticaId,
        accion: "COBRAR",
        estadoAnterior: from as EstadoCobroEnvio,
        estadoNuevo: "COBRADO",
        importe: importe.value,
        medioPago: medio as MedioPagoEnvio,
        observacion: input.idempotencyKey
          ? `idem:${input.idempotencyKey}${input.observacion ? ` · ${input.observacion}` : ""}`
          : input.observacion?.trim() || null,
        comprobanteUrl: input.comprobanteUrl ?? null,
        requiereRendicion,
        tenedorFondos: tenedor.value as TenedorFondosCobro,
        rendicionKey,
        userId: input.actorUserId,
        choferId: input.actorChoferId ?? null,
        cobradoAt,
      },
    });

    await tx.envio.update({
      where: { id: envio.id },
      data: {
        estadoCobro: "COBRADO",
        cobradoAt,
        cobradoImporte: importe.value,
        medioPagoReal: medio as MedioPagoEnvio,
        cobroObservacion: input.observacion?.trim() || null,
        cobroComprobanteUrl: input.comprobanteUrl ?? null,
        requiereRendicion,
        entregadoSinCobrarMotivo: null,
      },
    });

    return row;
  });

  await logAudit({
    userId: input.actorUserId,
    logisticaId: input.logisticaId,
    accion: "COBRO_ENVIO",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: `${from}→COBRADO · $${importe.value} · ${medio} · tenedor=${tenedor.value}`,
  });

  return { success: true as const, cobroId: cobro.id };
}

export async function anularOReintegrarCobro(input: {
  envioId: string;
  logisticaId: string;
  actorUserId: string;
  to: "ANULADO" | "REINTEGRADO";
  motivo: string;
}) {
  const motivo = input.motivo.trim();
  if (!motivo) return { error: "Motivo obligatorio" };

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(input.logisticaId) },
    select: { id: true, tipoOrigen: true, estadoCobro: true },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.tipoOrigen !== "PARTICULAR") {
    return { error: "Solo aplica a envíos particulares" };
  }

  const from = (envio.estadoCobro ?? "PENDIENTE") as EstadoCobroEnvioValue;
  if (!canTransitionEstadoCobro(from, input.to)) {
    return { error: `Transición inválida ${from} → ${input.to}` };
  }

  // Bloquear si cobro retenido ya está en liquidación vigente (borrador/cerrada)
  const cobroActivo = await prisma.envioCobro.findFirst({
    where: {
      envioId: envio.id,
      accion: "COBRAR",
      estadoNuevo: "COBRADO",
      liquidacionId: { not: null },
    },
    include: {
      liquidacion: { select: { id: true, estado: true } },
    },
    orderBy: { cobradoAt: "desc" },
  });
  if (
    cobroActivo?.liquidacion &&
    cobroActivo.liquidacion.estado !== "PAGADA"
  ) {
    return {
      error:
        "Este cobro ya está en una liquidación abierta. Eliminá o cerrá la liquidación antes.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.envioCobro.create({
      data: {
        envioId: envio.id,
        logisticaId: input.logisticaId,
        accion: input.to === "ANULADO" ? "ANULAR" : "REINTEGRAR",
        estadoAnterior: from as EstadoCobroEnvio,
        estadoNuevo: input.to,
        motivo,
        userId: input.actorUserId,
        requiereRendicion: false,
        tenedorFondos: null,
        rendicionKey: null,
      },
    });
    await tx.envio.update({
      where: { id: envio.id },
      data: {
        estadoCobro: input.to,
        requiereRendicion: false,
      },
    });
    // Liberar claves legacy; no tocar liquidacionId de cobros históricos liquidados
    await tx.envioCobro.updateMany({
      where: {
        envioId: envio.id,
        rendicionKey: { not: null },
        liquidacionId: null,
      },
      data: {
        rendicionKey: null,
        requiereRendicion: false,
      },
    });
  });

  await logAudit({
    userId: input.actorUserId,
    logisticaId: input.logisticaId,
    accion: input.to === "ANULADO" ? "ANULAR_COBRO" : "REINTEGRAR_COBRO",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: `${from}→${input.to} · ${motivo}`,
  });

  return { success: true as const };
}

export async function registrarEntregarSinCobrar(input: {
  envioId: string;
  logisticaId: string;
  actorUserId: string;
  actorChoferId?: string | null;
  motivo: string;
}) {
  const motivo = input.motivo.trim();
  if (!motivo) return { error: "Motivo obligatorio para entregar sin cobrar" };

  const envio = await prisma.envio.findFirst({
    where: { id: input.envioId, ...envioWhereLogistica(input.logisticaId) },
    select: {
      id: true,
      tipoOrigen: true,
      estadoCobro: true,
      pagador: true,
    },
  });
  if (!envio) return { error: "Envío no encontrado" };
  if (envio.tipoOrigen !== "PARTICULAR") return { error: "No aplica" };
  if (envio.pagador !== "DESTINATARIO") {
    return { error: "Solo cuando paga el destinatario" };
  }
  if ((envio.estadoCobro ?? "PENDIENTE") !== "PENDIENTE") {
    return { error: "El cobro ya no está pendiente" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.envioCobro.create({
      data: {
        envioId: envio.id,
        logisticaId: input.logisticaId,
        accion: "ENTREGAR_SIN_COBRAR",
        estadoAnterior: "PENDIENTE",
        estadoNuevo: "PENDIENTE",
        motivo,
        userId: input.actorUserId,
        choferId: input.actorChoferId ?? null,
      },
    });
    await tx.envio.update({
      where: { id: envio.id },
      data: { entregadoSinCobrarMotivo: motivo },
    });
  });

  await logAudit({
    userId: input.actorUserId,
    logisticaId: input.logisticaId,
    accion: "ENTREGAR_SIN_COBRAR",
    entidad: "Envio",
    entidadId: envio.id,
    detalle: motivo,
  });

  return { success: true as const };
}
