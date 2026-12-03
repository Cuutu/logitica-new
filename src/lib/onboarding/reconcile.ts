import "server-only";

import { createHash } from "crypto";
import type {
  CanalIngresoEsperado,
  EstadoOnboarding,
  OnboardingRiesgo,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getOnboardingThresholds } from "@/lib/onboarding/config";
import {
  deriveOnboarding,
  proposeRecoveryEvents,
  reglasAAutoResolver,
} from "@/lib/onboarding/derive";
import { gatherOnboardingSignals } from "@/lib/onboarding/signals";
import { proposeAcciones } from "@/lib/onboarding/propose";
import { dispatchOnboardingChannels } from "@/lib/onboarding/channel";
import type { EstadoPipeline } from "@/lib/onboarding/states";

function asJson(
  value: Record<string, unknown> | undefined,
): Prisma.InputJsonValue | undefined {
  if (!value) return undefined;
  return value as Prisma.InputJsonValue;
}

export async function ensureLogisticaOnboarding(logisticaId: string) {
  return prisma.logisticaOnboarding.upsert({
    where: { logisticaId },
    create: { logisticaId },
    update: {},
  });
}

function eventDedupe(
  tipo: string,
  senal: string,
  ref?: string | null,
): string {
  return `${tipo}:${senal}${ref ? `:${ref}` : ""}`;
}

async function recordEvent(input: {
  onboardingId: string;
  tipo: string;
  senal: string;
  desdeEstado?: EstadoOnboarding | null;
  haciaEstado?: EstadoOnboarding | null;
  detalle?: string;
  payload?: Record<string, unknown>;
  ref?: string | null;
}) {
  const dedupeKey = eventDedupe(input.tipo, input.senal, input.ref);
  await prisma.onboardingEvento.upsert({
    where: {
      onboardingId_dedupeKey: {
        onboardingId: input.onboardingId,
        dedupeKey,
      },
    },
    create: {
      onboardingId: input.onboardingId,
      tipo: input.tipo,
      senal: input.senal,
      desdeEstado: input.desdeEstado ?? null,
      haciaEstado: input.haciaEstado ?? null,
      detalle: input.detalle ?? null,
      payload: asJson(input.payload),
      dedupeKey,
    },
    update: {},
  });
}

/**
 * Reconcilia snapshot desde señales reales + propone acciones.
 * Idempotente; seguro ante reintentos de cron.
 */
export async function reconcileLogisticaOnboarding(
  logisticaId: string,
  opts?: { csvErrorFingerprint?: string | null },
): Promise<{ ok: true; estado: string } | { ok: false; error: string }> {
  const signals = await gatherOnboardingSignals(logisticaId);
  if (!signals) return { ok: false, error: "logistica_not_found" };

  const thresholds = getOnboardingThresholds();
  const derived = deriveOnboarding(signals, thresholds);

  const row = await ensureLogisticaOnboarding(logisticaId);
  const prevEstado = row.estado;
  const prevHito = row.hitoAlcanzado;
  const prevEnRiesgoMotivo = row.enRiesgoMotivo;
  const now = new Date();

  await prisma.logisticaOnboarding.update({
    where: { id: row.id },
    data: {
      estado: derived.estado as EstadoOnboarding,
      hitoAlcanzado: derived.hitoAlcanzado as EstadoOnboarding,
      porcentajeAvance: derived.porcentajeAvance,
      pasoBloqueado: (derived.pasoBloqueado as EstadoOnboarding | null) ?? null,
      riesgoNivel: derived.riesgo.nivel as OnboardingRiesgo,
      enRiesgoMotivo: derived.riesgo.motivo,
      primerLoginAt: derived.primerLoginAt,
      primerLoginUserId: derived.primerLoginUserId,
      configuracionIniciadaAt: derived.configuracionIniciadaAt,
      configuracionSenal: derived.configuracionSenal,
      primerPaqueteAt: derived.primerPaqueteAt,
      primerPaqueteId: derived.primerPaqueteId,
      primeraRutaDespachadaAt: derived.primeraRutaDespachadaAt,
      primeraRutaId: derived.primeraRutaId,
      primeraEntregaAt: derived.primeraEntregaAt,
      primerEnvioEntregadoId: derived.primerEnvioEntregadoId,
      clienteActivoAt: derived.clienteActivoAt,
      envioRecurrenciaId: derived.envioRecurrenciaId,
      recurrenteDentroVentana: derived.recurrenteDentroVentana,
      diasHastaReoperacion: derived.diasHastaReoperacion,
      ultimaOperacionAt: derived.ultimaOperacionAt,
      paquetesOperados: derived.paquetesOperados,
      paquetesCargados: derived.paquetesCargados,
      reconciliadoAt: now,
    },
  });

  // Timeline: cuenta creada
  await recordEvent({
    onboardingId: row.id,
    tipo: "HITO",
    senal: "CUENTA_CREADA",
    haciaEstado: "CUENTA_CREADA",
    detalle: "Logística habilitada",
    ref: logisticaId,
  });

  if (derived.primerLoginAt) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "ACCESO_ACTIVADO",
      desdeEstado: prevHito,
      haciaEstado: "ACCESO_ACTIVADO",
      detalle: "Primer login real de ADMIN",
      ref: derived.primerLoginUserId,
      payload: { at: derived.primerLoginAt.toISOString() },
    });
  }

  if (derived.configuracionIniciadaAt && derived.configuracionSenal) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "CONFIGURACION_INICIADA",
      haciaEstado: "CONFIGURACION_INICIADA",
      detalle: `Señal: ${derived.configuracionSenal}`,
      ref: derived.configuracionSenal,
      payload: { senal: derived.configuracionSenal },
    });
  }

  if (derived.primerPaqueteAt) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "PRIMER_PAQUETE_CARGADO",
      haciaEstado: "PRIMER_PAQUETE_CARGADO",
      detalle: "Primer envío cargado",
      ref: derived.primerPaqueteId,
    });
  }

  if (derived.primeraRutaDespachadaAt) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "PRIMERA_RUTA_DESPACHADA",
      haciaEstado: "PRIMERA_RUTA_DESPACHADA",
      detalle: "Ruta en EN_CURSO/FINALIZADA",
      ref: derived.primeraRutaId,
      payload: { at: derived.primeraRutaDespachadaAt.toISOString() },
    });
  }

  if (derived.primeraEntregaAt) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "PRIMERA_ENTREGA_COMPLETADA",
      haciaEstado: "PRIMERA_ENTREGA_COMPLETADA",
      detalle: "Primer EventoEnvio ENTREGADO",
      ref: derived.primerEnvioEntregadoId,
    });
  }

  if (derived.clienteActivoAt) {
    const dentro = derived.recurrenteDentroVentana === true;
    await recordEvent({
      onboardingId: row.id,
      tipo: "HITO",
      senal: "CLIENTE_ACTIVO",
      haciaEstado: "CLIENTE_ACTIVO",
      detalle: dentro
        ? "Nuevo Envio post primera entrega (dentro de ventana de calidad)"
        : "Nuevo Envio post primera entrega (fuera de ventana; activo igual)",
      ref: derived.envioRecurrenciaId,
      payload: {
        at: derived.clienteActivoAt.toISOString(),
        diasHastaReoperacion: derived.diasHastaReoperacion,
        recurrenteDentroVentana: derived.recurrenteDentroVentana,
      },
    });
  }

  for (const ev of proposeRecoveryEvents({
    derived,
    prevEnRiesgoMotivo,
    prevEstado,
    prevHito,
  })) {
    await recordEvent({
      onboardingId: row.id,
      tipo: ev.tipo,
      senal: ev.senal,
      haciaEstado: "CLIENTE_ACTIVO",
      desdeEstado: prevEstado,
      detalle: ev.detalle,
      ref: ev.dedupeRef,
      payload: ev.payload,
    });
  }

  // Auto-resolver acciones pendientes tras recuperación
  const autoReglas = reglasAAutoResolver(derived);
  if (autoReglas.length > 0) {
    await prisma.onboardingAccion.updateMany({
      where: {
        onboardingId: row.id,
        regla: { in: autoReglas },
        estado: "PENDIENTE",
      },
      data: {
        estado: "RESUELTA",
        resueltaAt: now,
        notas: "Auto-resuelta: reoperación / actividad operativa detectada",
      },
    });
  }

  if (derived.riesgo.enRiesgo && derived.riesgo.codigo) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "RIESGO",
      senal: derived.riesgo.codigo,
      haciaEstado: "CLIENTE_EN_RIESGO",
      desdeEstado: prevEstado,
      detalle: derived.riesgo.motivo ?? undefined,
      ref: derived.riesgo.codigo,
    });
  }

  if (
    prevHito !== derived.hitoAlcanzado ||
    prevEstado !== (derived.estado as EstadoOnboarding)
  ) {
    await recordEvent({
      onboardingId: row.id,
      tipo: "TRANSICION",
      senal: `${prevEstado}->${derived.estado}`,
      desdeEstado: prevEstado,
      haciaEstado: derived.estado as EstadoOnboarding,
      detalle: `Hito ${prevHito} → ${derived.hitoAlcanzado}`,
      ref: `${prevEstado}_${derived.estado}_${derived.hitoAlcanzado}`,
    });
  }

  // Acciones
  const logistica = await prisma.logistica.findUnique({
    where: { id: logisticaId },
    select: {
      nombre: true,
      users: {
        where: { rol: "ADMIN" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { nombre: true, email: true },
      },
      onboarding: {
        select: {
          responsableComercial: { select: { nombre: true } },
        },
      },
    },
  });

  const proposed = proposeAcciones({
    signals,
    derived,
    thresholds,
    ctx: {
      nombreAdmin: logistica?.users[0]?.nombre ?? logistica?.nombre ?? "hola",
      nombreLogistica: logistica?.nombre ?? "tu operación",
      nombreResponsableTukit:
        logistica?.onboarding?.responsableComercial?.nombre ?? null,
    },
    csvErrorFingerprint: opts?.csvErrorFingerprint,
  });

  for (const accion of proposed) {
    const existing = await prisma.onboardingAccion.findUnique({
      where: {
        onboardingId_dedupeKey: {
          onboardingId: row.id,
          dedupeKey: accion.dedupeKey,
        },
      },
      select: { id: true },
    });
    if (existing) continue;

    await prisma.onboardingAccion.create({
      data: {
        onboardingId: row.id,
        regla: accion.regla,
        dedupeKey: accion.dedupeKey,
        motivo: accion.motivo,
        mensajeSugerido: accion.mensajeSugerido,
        enlaceRelativo: accion.enlaceRelativo,
        payload: asJson(accion.payload),
      },
    });

    await dispatchOnboardingChannels({
      toName: logistica?.users[0]?.nombre ?? "",
      toEmail: logistica?.users[0]?.email,
      message: accion.mensajeSugerido,
      logisticaId,
      regla: accion.regla,
    });
  }

  return { ok: true, estado: derived.estado };
}

export async function reconcileAllOnboardings(opts?: {
  limit?: number;
}): Promise<{ processed: number; errors: number }> {
  const limit = opts?.limit ?? 500;
  const logisticas = await prisma.logistica.findMany({
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  let processed = 0;
  let errors = 0;
  for (const l of logisticas) {
    await ensureLogisticaOnboarding(l.id);
    const r = await reconcileLogisticaOnboarding(l.id);
    if (r.ok) processed += 1;
    else errors += 1;
  }
  return { processed, errors };
}

export function csvErrorFingerprint(errors: string[]): string {
  const sample = errors.slice(0, 5).join("|").slice(0, 200);
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256")
    .update(`${day}:${sample}`)
    .digest("hex")
    .slice(0, 16);
}

export async function updateOnboardingComercial(
  logisticaId: string,
  data: {
    volumenMensualEstimado?: number | null;
    canalIngresoEsperado?: CanalIngresoEsperado | null;
    responsableComercialUserId?: string | null;
    proximaAccion?: string | null;
  },
) {
  await ensureLogisticaOnboarding(logisticaId);
  return prisma.logisticaOnboarding.update({
    where: { logisticaId },
    data: {
      volumenMensualEstimado: data.volumenMensualEstimado,
      canalIngresoEsperado: data.canalIngresoEsperado,
      responsableComercialUserId: data.responsableComercialUserId,
      proximaAccion: data.proximaAccion,
    },
  });
}

/** Fire-and-forget seguro para hooks operativos. */
export function scheduleOnboardingReconcile(
  logisticaId: string,
  opts?: { csvErrorFingerprint?: string | null },
) {
  void reconcileLogisticaOnboarding(logisticaId, opts).catch((err) => {
    console.error("[onboarding.reconcile]", logisticaId, err);
  });
}

export type { EstadoPipeline };
