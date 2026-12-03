import type { DerivedOnboarding } from "@/lib/onboarding/derive";
import type { OnboardingSignals } from "@/lib/onboarding/derive";
import type { OnboardingThresholds } from "@/lib/onboarding/config";
import { daysToMs, hoursToMs } from "@/lib/onboarding/config";
import { buildMensaje, enlaceParaRegla } from "@/lib/onboarding/messages";
import { ESTADO_ONBOARDING_LABELS } from "@/lib/onboarding/states";

export type ProposedAccion = {
  regla:
    | "SIN_LOGIN"
    | "SIN_PRIMER_PAQUETE"
    | "CSV_ERROR"
    | "SIN_CHOFER_O_RUTA"
    | "PRIMERA_ENTREGA"
    | "SIN_REOPERAR"
    | "ACTIVO_INACTIVO";
  dedupeKey: string;
  motivo: string;
  mensajeSugerido: string;
  enlaceRelativo: string;
  payload?: Record<string, unknown>;
};

export type AccionMessageCtx = {
  nombreAdmin: string;
  nombreLogistica: string;
  nombreResponsableTukit: string | null;
};

/**
 * Propone acciones idempotentes. La dedupeKey es estable por episodio;
 * si la acción ya existe (pendiente/resuelta/descartada), no se recrea.
 */
export function proposeAcciones(input: {
  signals: OnboardingSignals;
  derived: DerivedOnboarding;
  thresholds: OnboardingThresholds;
  ctx: AccionMessageCtx;
  now?: Date;
  /** Fingerprint de error CSV reciente (opcional, desde hook) */
  csvErrorFingerprint?: string | null;
}): ProposedAccion[] {
  const { signals, derived, thresholds, ctx } = input;
  const now = input.now ?? new Date();
  const out: ProposedAccion[] = [];

  const msgCtx = {
    nombreAdmin: ctx.nombreAdmin,
    nombreLogistica: ctx.nombreLogistica,
    pasoPendiente: derived.pasoBloqueado
      ? ESTADO_ONBOARDING_LABELS[derived.pasoBloqueado]
      : null,
    cantidadPaquetes: signals.paquetesCargados,
    nombreResponsableTukit: ctx.nombreResponsableTukit,
    enlaceRelativo: "",
  };

  const push = (
    regla: ProposedAccion["regla"],
    dedupeKey: string,
    motivo: string,
    extra?: Record<string, unknown>,
  ) => {
    const enlace = enlaceParaRegla(regla);
    out.push({
      regla,
      dedupeKey,
      motivo,
      mensajeSugerido: buildMensaje(regla, { ...msgCtx, enlaceRelativo: enlace }),
      enlaceRelativo: enlace,
      payload: extra,
    });
  };

  // 1. Sin login
  if (
    !signals.primerAdminLoginAt &&
    now.getTime() - signals.createdAt.getTime() >=
      hoursToMs(thresholds.riesgoSinLoginHoras)
  ) {
    push(
      "SIN_LOGIN",
      `sin_login:${signals.logisticaId}`,
      `Cuenta creada sin login real > ${thresholds.riesgoSinLoginHoras}h`,
    );
  }

  // 2. Sin primer paquete
  if (
    signals.primerAdminLoginAt &&
    !signals.primerPaqueteAt &&
    now.getTime() - signals.primerAdminLoginAt.getTime() >=
      hoursToMs(thresholds.riesgoSinPaqueteHoras)
  ) {
    push(
      "SIN_PRIMER_PAQUETE",
      `sin_paquete:${signals.logisticaId}`,
      `Login sin paquetes > ${thresholds.riesgoSinPaqueteHoras}h`,
    );
  }

  // 3. CSV error (solo si hook aporta fingerprint)
  if (input.csvErrorFingerprint) {
    push(
      "CSV_ERROR",
      `csv_error:${signals.logisticaId}:${input.csvErrorFingerprint}`,
      "Error al importar CSV",
      { fingerprint: input.csvErrorFingerprint },
    );
  }

  // 4. Paquetes sin chofer o sin ruta despachada
  if (
    signals.primerPaqueteAt &&
    !signals.primeraRutaDespachadaAt &&
    (!signals.tieneChofer ||
      now.getTime() - signals.primerPaqueteAt.getTime() >=
        hoursToMs(Math.min(24, thresholds.riesgoSinRutaHoras)))
  ) {
    push(
      "SIN_CHOFER_O_RUTA",
      `sin_ruta:${signals.logisticaId}`,
      signals.tieneChofer
        ? "Paquetes cargados sin ruta despachada"
        : "Paquetes cargados sin chofer ni ruta",
    );
  }

  // 5. Primera entrega (celebración / follow-up)
  if (signals.primeraEntregaAt && signals.primerEnvioEntregadoId) {
    push(
      "PRIMERA_ENTREGA",
      `primera_entrega:${signals.logisticaId}:${signals.primerEnvioEntregadoId}`,
      "Primera entrega completada",
      { envioId: signals.primerEnvioEntregadoId },
    );
  }

  // 6. Operó una vez y no volvió
  if (
    signals.primeraEntregaAt &&
    !derived.clienteActivoAt &&
    derived.hitoAlcanzado === "PRIMERA_ENTREGA_COMPLETADA" &&
    now.getTime() - signals.primeraEntregaAt.getTime() >=
      daysToMs(thresholds.riesgoSinReoperarDias)
  ) {
    push(
      "SIN_REOPERAR",
      `sin_reoperar:${signals.logisticaId}:${signals.primeraEntregaAt.toISOString()}`,
      `Sin reoperar tras primera entrega (${thresholds.riesgoSinReoperarDias}d)`,
    );
  }

  // 7. Activo inactivo
  if (derived.hitoAlcanzado === "CLIENTE_ACTIVO") {
    const anchor =
      signals.ultimaOperacionAt ??
      derived.clienteActivoAt ??
      signals.primeraEntregaAt;
    if (
      anchor &&
      now.getTime() - anchor.getTime() >=
        daysToMs(thresholds.riesgoActivoInactivoDias)
    ) {
      push(
        "ACTIVO_INACTIVO",
        `activo_inactivo:${signals.logisticaId}:${anchor.toISOString().slice(0, 10)}`,
        `Sin operación > ${thresholds.riesgoActivoInactivoDias}d siendo activo`,
        { anchor: anchor.toISOString() },
      );
    }
  }

  return out;
}
