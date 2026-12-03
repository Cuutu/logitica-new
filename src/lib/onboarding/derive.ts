import type { OnboardingThresholds } from "@/lib/onboarding/config";
import { daysToMs, hoursToMs } from "@/lib/onboarding/config";
import {
  AVANCE_POR_HITO,
  maxHito,
  nextPaso,
  type ConfiguracionSenal,
  type EstadoOnboardingValue,
  type EstadoPipeline,
} from "@/lib/onboarding/states";

export type OnboardingSignals = {
  logisticaId: string;
  createdAt: Date;
  /** Primer login real de un ADMIN de la logística */
  primerAdminLoginAt: Date | null;
  primerAdminLoginUserId: string | null;
  depositoConfigured: boolean;
  depositoAt: Date | null;
  primeraZonaAt: Date | null;
  primerClienteComercialAt: Date | null;
  primerChoferAt: Date | null;
  primerPaqueteAt: Date | null;
  primerPaqueteId: string | null;
  paquetesCargados: number;
  /** Primera ruta EN_CURSO|FINALIZADA; fecha = startedAt ?? createdAt */
  primeraRutaDespachadaAt: Date | null;
  primeraRutaId: string | null;
  primeraEntregaAt: Date | null;
  primerEnvioEntregadoId: string | null;
  paquetesOperados: number;
  /**
   * Primer Envio creado DESPUÉS de primeraEntregaAt (createdAt > primeraEntregaAt).
   */
  primerEnvioPostEntregaAt: Date | null;
  primerEnvioPostEntregaId: string | null;
  /** Max de createdAt envíos / startedAt rutas / ENTREGADO events */
  ultimaOperacionAt: Date | null;
  tieneChofer: boolean;
};

export type DerivedRisk = {
  enRiesgo: boolean;
  nivel: "BAJO" | "MEDIO" | "ALTO";
  motivo: string | null;
  codigo:
    | "SIN_LOGIN"
    | "SIN_PAQUETE"
    | "SIN_RUTA"
    | "SIN_REOPERAR"
    | "ACTIVO_INACTIVO"
    | null;
};

export type DerivedOnboarding = {
  hitoAlcanzado: EstadoPipeline;
  estado: EstadoOnboardingValue;
  porcentajeAvance: number;
  pasoBloqueado: EstadoPipeline | null;
  riesgo: DerivedRisk;
  configuracionIniciadaAt: Date | null;
  configuracionSenal: ConfiguracionSenal | null;
  primerLoginAt: Date | null;
  primerLoginUserId: string | null;
  primerPaqueteAt: Date | null;
  primerPaqueteId: string | null;
  primeraRutaDespachadaAt: Date | null;
  primeraRutaId: string | null;
  primeraEntregaAt: Date | null;
  primerEnvioEntregadoId: string | null;
  /** Alias de activación (= primera reoperación real). */
  clienteActivoAt: Date | null;
  envioRecurrenciaId: string | null;
  /** Métrica: reoperó dentro de la ventana configurable (no bloquea activo). */
  recurrenteDentroVentana: boolean | null;
  diasHastaReoperacion: number | null;
  ultimaOperacionAt: Date | null;
  paquetesOperados: number;
  paquetesCargados: number;
  diasHastaPrimeraEntrega: number | null;
};

function pickEarliestSenal(
  candidates: Array<{ at: Date; senal: ConfiguracionSenal }>,
): { at: Date; senal: ConfiguracionSenal } | null {
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => (a.at <= b.at ? a : b));
}

export function deriveConfiguracion(signals: OnboardingSignals): {
  at: Date | null;
  senal: ConfiguracionSenal | null;
} {
  const candidates: Array<{ at: Date; senal: ConfiguracionSenal }> = [];
  if (signals.depositoConfigured && signals.depositoAt) {
    candidates.push({ at: signals.depositoAt, senal: "DEPOSITO" });
  }
  if (signals.primeraZonaAt) {
    candidates.push({ at: signals.primeraZonaAt, senal: "ZONA" });
  }
  if (signals.primerClienteComercialAt) {
    candidates.push({ at: signals.primerClienteComercialAt, senal: "CLIENTE" });
  }
  if (signals.primerChoferAt) {
    candidates.push({ at: signals.primerChoferAt, senal: "CHOFER" });
  }
  const first = pickEarliestSenal(candidates);
  return { at: first?.at ?? null, senal: first?.senal ?? null };
}

/**
 * Métrica de calidad del onboarding (independiente de CLIENTE_ACTIVO).
 * Límite inclusivo: exactamente ventanaDias cuenta como dentro.
 */
export function computeRecurrenciaMetrics(
  primeraEntregaAt: Date | null,
  primerEnvioPostEntregaAt: Date | null,
  ventanaDias: number,
): {
  diasHastaReoperacion: number | null;
  recurrenteDentroVentana: boolean | null;
} {
  if (!primeraEntregaAt || !primerEnvioPostEntregaAt) {
    return { diasHastaReoperacion: null, recurrenteDentroVentana: null };
  }
  const deltaMs =
    primerEnvioPostEntregaAt.getTime() - primeraEntregaAt.getTime();
  if (deltaMs < 0) {
    return { diasHastaReoperacion: null, recurrenteDentroVentana: null };
  }
  const diasHastaReoperacion = Math.round(deltaMs / daysToMs(1));
  const recurrenteDentroVentana = deltaMs <= daysToMs(ventanaDias);
  return { diasHastaReoperacion, recurrenteDentroVentana };
}

export function deriveHito(signals: OnboardingSignals): {
  hito: EstadoPipeline;
  clienteActivoAt: Date | null;
  envioRecurrenciaId: string | null;
} {
  let hito: EstadoPipeline = "CUENTA_CREADA";

  if (signals.primerAdminLoginAt) {
    hito = maxHito(hito, "ACCESO_ACTIVADO");
  }

  const config = deriveConfiguracion(signals);
  if (config.at) {
    hito = maxHito(hito, "CONFIGURACION_INICIADA");
  }

  if (signals.primerPaqueteAt) {
    hito = maxHito(hito, "PRIMER_PAQUETE_CARGADO");
  }

  if (signals.primeraRutaDespachadaAt) {
    hito = maxHito(hito, "PRIMERA_RUTA_DESPACHADA");
  }

  if (signals.primeraEntregaAt) {
    hito = maxHito(hito, "PRIMERA_ENTREGA_COMPLETADA");
  }

  let clienteActivoAt: Date | null = null;
  let envioRecurrenciaId: string | null = null;

  // Activo = cualquier nuevo Envio post primera entrega (sin techo de días).
  if (
    signals.primeraEntregaAt &&
    signals.primerEnvioPostEntregaAt &&
    signals.primerEnvioPostEntregaId
  ) {
    const delta =
      signals.primerEnvioPostEntregaAt.getTime() -
      signals.primeraEntregaAt.getTime();
    if (delta >= 0) {
      hito = maxHito(hito, "CLIENTE_ACTIVO");
      clienteActivoAt = signals.primerEnvioPostEntregaAt;
      envioRecurrenciaId = signals.primerEnvioPostEntregaId;
    }
  }

  return { hito, clienteActivoAt, envioRecurrenciaId };
}

export function deriveRisk(
  signals: OnboardingSignals,
  hito: EstadoPipeline,
  clienteActivoAt: Date | null,
  thresholds: OnboardingThresholds,
  now: Date,
): DerivedRisk {
  const nowMs = now.getTime();

  // 1. Cuenta creada sin login real > 48h
  if (!signals.primerAdminLoginAt) {
    if (
      nowMs - signals.createdAt.getTime() >=
      hoursToMs(thresholds.riesgoSinLoginHoras)
    ) {
      return {
        enRiesgo: true,
        nivel: "ALTO",
        motivo: `Sin login real de admin tras ${thresholds.riesgoSinLoginHoras}h`,
        codigo: "SIN_LOGIN",
      };
    }
  }

  // 2. Ingresó pero no cargó paquetes > 72h
  if (signals.primerAdminLoginAt && !signals.primerPaqueteAt) {
    if (
      nowMs - signals.primerAdminLoginAt.getTime() >=
      hoursToMs(thresholds.riesgoSinPaqueteHoras)
    ) {
      return {
        enRiesgo: true,
        nivel: "ALTO",
        motivo: `Sin primer paquete tras ${thresholds.riesgoSinPaqueteHoras}h del login`,
        codigo: "SIN_PAQUETE",
      };
    }
  }

  // 3. Cargó paquetes pero no despachó ruta > 48h
  if (signals.primerPaqueteAt && !signals.primeraRutaDespachadaAt) {
    if (
      nowMs - signals.primerPaqueteAt.getTime() >=
      hoursToMs(thresholds.riesgoSinRutaHoras)
    ) {
      return {
        enRiesgo: true,
        nivel: "MEDIO",
        motivo: `Sin ruta despachada tras ${thresholds.riesgoSinRutaHoras}h del primer paquete`,
        codigo: "SIN_RUTA",
      };
    }
  }

  // 4. Primera entrega sin reoperación tras ventana (alerta; se limpia al reoperar)
  if (
    signals.primeraEntregaAt &&
    !clienteActivoAt &&
    hito === "PRIMERA_ENTREGA_COMPLETADA"
  ) {
    if (
      nowMs - signals.primeraEntregaAt.getTime() >=
      daysToMs(thresholds.riesgoSinReoperarDias)
    ) {
      return {
        enRiesgo: true,
        nivel: "ALTO",
        motivo: `Sin nueva operación tras primera entrega (${thresholds.riesgoSinReoperarDias}d)`,
        codigo: "SIN_REOPERAR",
      };
    }
  }

  // 5. Activo sin actividad operativa > 30d
  if (hito === "CLIENTE_ACTIVO") {
    const anchor =
      signals.ultimaOperacionAt ?? clienteActivoAt ?? signals.primeraEntregaAt;
    if (
      anchor &&
      nowMs - anchor.getTime() >= daysToMs(thresholds.riesgoActivoInactivoDias)
    ) {
      return {
        enRiesgo: true,
        nivel: "MEDIO",
        motivo: `Operador activo sin operación en ${thresholds.riesgoActivoInactivoDias}d`,
        codigo: "ACTIVO_INACTIVO",
      };
    }
  }

  return {
    enRiesgo: false,
    nivel: "BAJO",
    motivo: null,
    codigo: null,
  };
}

/** Reglas pendientes a auto-resolver tras recuperación operativa. */
export function reglasAAutoResolver(
  derived: DerivedOnboarding,
): Array<"SIN_REOPERAR" | "ACTIVO_INACTIVO"> {
  const out: Array<"SIN_REOPERAR" | "ACTIVO_INACTIVO"> = [];
  if (derived.clienteActivoAt) {
    out.push("SIN_REOPERAR");
  }
  if (
    derived.hitoAlcanzado === "CLIENTE_ACTIVO" &&
    derived.riesgo.codigo !== "ACTIVO_INACTIVO"
  ) {
    out.push("ACTIVO_INACTIVO");
  }
  return out;
}

export type RecoveryEventProposal = {
  tipo: "ACTIVACION" | "RECUPERACION";
  senal: string;
  detalle: string;
  dedupeRef: string;
  payload: Record<string, unknown>;
};

/**
 * Eventos de activación / recuperación (idempotentes vía dedupeRef).
 */
export function proposeRecoveryEvents(input: {
  derived: DerivedOnboarding;
  prevEnRiesgoMotivo: string | null;
  prevEstado: string;
  prevHito: string;
}): RecoveryEventProposal[] {
  const { derived, prevEnRiesgoMotivo, prevEstado, prevHito } = input;
  const out: RecoveryEventProposal[] = [];

  if (derived.clienteActivoAt && derived.envioRecurrenciaId) {
    const dentro = derived.recurrenteDentroVentana === true;
    out.push({
      tipo: "ACTIVACION",
      senal: dentro
        ? "REOPERACION_DENTRO_VENTANA"
        : "REOPERACION_FUERA_VENTANA",
      detalle: dentro
        ? "Reoperó dentro de la ventana de calidad"
        : "Reoperó fuera de la ventana; quedó activo igual",
      dedupeRef: derived.envioRecurrenciaId,
      payload: {
        at: derived.clienteActivoAt.toISOString(),
        diasHastaReoperacion: derived.diasHastaReoperacion,
        recurrenteDentroVentana: derived.recurrenteDentroVentana,
        envioId: derived.envioRecurrenciaId,
      },
    });
  }

  const prevSinReoperar =
    prevEstado === "CLIENTE_EN_RIESGO" &&
    (prevEnRiesgoMotivo?.includes("Sin nueva operación") ||
      prevHito === "PRIMERA_ENTREGA_COMPLETADA") &&
    Boolean(derived.clienteActivoAt);

  if (prevSinReoperar && derived.envioRecurrenciaId) {
    out.push({
      tipo: "RECUPERACION",
      senal: "RECUPERACION_SIN_REOPERAR",
      detalle: "Retomó operación tras alerta SIN_REOPERAR",
      dedupeRef: `sin_reoperar:${derived.envioRecurrenciaId}`,
      payload: {
        fueraVentana: derived.recurrenteDentroVentana === false,
        diasHastaReoperacion: derived.diasHastaReoperacion,
      },
    });
  }

  const prevActivoInactivo =
    prevEstado === "CLIENTE_EN_RIESGO" &&
    (prevEnRiesgoMotivo?.includes("sin operación") ||
      prevEnRiesgoMotivo?.toLowerCase().includes("activo")) &&
    prevHito === "CLIENTE_ACTIVO";

  if (
    prevActivoInactivo &&
    derived.hitoAlcanzado === "CLIENTE_ACTIVO" &&
    derived.riesgo.codigo !== "ACTIVO_INACTIVO" &&
    derived.ultimaOperacionAt
  ) {
    out.push({
      tipo: "RECUPERACION",
      senal: "RECUPERACION_ACTIVO_INACTIVO",
      detalle: "Retomó operación tras alerta ACTIVO_INACTIVO",
      dedupeRef: `activo_inactivo:${derived.ultimaOperacionAt.toISOString().slice(0, 10)}`,
      payload: {
        ultimaOperacionAt: derived.ultimaOperacionAt.toISOString(),
      },
    });
  }

  return out;
}

export function deriveOnboarding(
  signals: OnboardingSignals,
  thresholds: OnboardingThresholds,
  now: Date = new Date(),
): DerivedOnboarding {
  const config = deriveConfiguracion(signals);
  const { hito, clienteActivoAt, envioRecurrenciaId } = deriveHito(signals);
  const riesgo = deriveRisk(signals, hito, clienteActivoAt, thresholds, now);
  const recurrencia = computeRecurrenciaMetrics(
    signals.primeraEntregaAt,
    signals.primerEnvioPostEntregaAt,
    thresholds.ventanaRecurrenciaDias,
  );

  const estado: EstadoOnboardingValue = riesgo.enRiesgo
    ? "CLIENTE_EN_RIESGO"
    : hito;

  const pasoBloqueado =
    hito === "CLIENTE_ACTIVO" && !riesgo.enRiesgo ? null : nextPaso(hito);

  let diasHastaPrimeraEntrega: number | null = null;
  if (signals.primeraEntregaAt) {
    diasHastaPrimeraEntrega = Math.max(
      0,
      Math.round(
        (signals.primeraEntregaAt.getTime() - signals.createdAt.getTime()) /
          daysToMs(1),
      ),
    );
  }

  return {
    hitoAlcanzado: hito,
    estado,
    porcentajeAvance: AVANCE_POR_HITO[hito],
    pasoBloqueado,
    riesgo,
    configuracionIniciadaAt: config.at,
    configuracionSenal: config.senal,
    primerLoginAt: signals.primerAdminLoginAt,
    primerLoginUserId: signals.primerAdminLoginUserId,
    primerPaqueteAt: signals.primerPaqueteAt,
    primerPaqueteId: signals.primerPaqueteId,
    primeraRutaDespachadaAt: signals.primeraRutaDespachadaAt,
    primeraRutaId: signals.primeraRutaId,
    primeraEntregaAt: signals.primeraEntregaAt,
    primerEnvioEntregadoId: signals.primerEnvioEntregadoId,
    clienteActivoAt,
    envioRecurrenciaId,
    recurrenteDentroVentana: recurrencia.recurrenteDentroVentana,
    diasHastaReoperacion: recurrencia.diasHastaReoperacion,
    ultimaOperacionAt: signals.ultimaOperacionAt,
    paquetesOperados: signals.paquetesOperados,
    paquetesCargados: signals.paquetesCargados,
    diasHastaPrimeraEntrega,
  };
}
