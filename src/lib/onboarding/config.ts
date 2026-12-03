/**
 * Umbrales configurables de onboarding / riesgo.
 * Override vía env sin redeploy de lógica.
 */

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export type OnboardingThresholds = {
  /** Días post primera entrega para crear nuevo Envio → CLIENTE_ACTIVO */
  ventanaRecurrenciaDias: number;
  /** Horas sin login real tras alta → riesgo */
  riesgoSinLoginHoras: number;
  /** Horas tras login sin cargar paquetes → riesgo */
  riesgoSinPaqueteHoras: number;
  /** Horas tras paquetes sin despachar ruta → riesgo */
  riesgoSinRutaHoras: number;
  /** Días post primera entrega sin nuevo Envio → riesgo */
  riesgoSinReoperarDias: number;
  /** Días sin operación tras CLIENTE_ACTIVO → riesgo */
  riesgoActivoInactivoDias: number;
};

export function getOnboardingThresholds(): OnboardingThresholds {
  return {
    ventanaRecurrenciaDias: intEnv("ONBOARDING_VENTANA_RECURRENCIA_DIAS", 14),
    riesgoSinLoginHoras: intEnv("ONBOARDING_RIESGO_SIN_LOGIN_HORAS", 48),
    riesgoSinPaqueteHoras: intEnv("ONBOARDING_RIESGO_SIN_PAQUETE_HORAS", 72),
    riesgoSinRutaHoras: intEnv("ONBOARDING_RIESGO_SIN_RUTA_HORAS", 48),
    riesgoSinReoperarDias: intEnv("ONBOARDING_RIESGO_SIN_REOPERAR_DIAS", 14),
    riesgoActivoInactivoDias: intEnv(
      "ONBOARDING_RIESGO_ACTIVO_INACTIVO_DIAS",
      30,
    ),
  };
}

export function hoursToMs(hours: number): number {
  return hours * 60 * 60 * 1000;
}

export function daysToMs(days: number): number {
  return days * 24 * 60 * 60 * 1000;
}
