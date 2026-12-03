export const ESTADOS_PIPELINE = [
  "CUENTA_CREADA",
  "ACCESO_ACTIVADO",
  "CONFIGURACION_INICIADA",
  "PRIMER_PAQUETE_CARGADO",
  "PRIMERA_RUTA_DESPACHADA",
  "PRIMERA_ENTREGA_COMPLETADA",
  "CLIENTE_ACTIVO",
] as const;

export type EstadoPipeline = (typeof ESTADOS_PIPELINE)[number];

export type EstadoOnboardingValue = EstadoPipeline | "CLIENTE_EN_RIESGO";

export const ESTADO_ONBOARDING_LABELS: Record<string, string> = {
  CUENTA_CREADA: "Cuenta creada",
  ACCESO_ACTIVADO: "Acceso activado",
  CONFIGURACION_INICIADA: "Configuración iniciada",
  PRIMER_PAQUETE_CARGADO: "Primer paquete cargado",
  PRIMERA_RUTA_DESPACHADA: "Primera ruta despachada",
  PRIMERA_ENTREGA_COMPLETADA: "Primera entrega completada",
  CLIENTE_ACTIVO: "Operador activo",
  CLIENTE_EN_RIESGO: "En riesgo",
};

export const AVANCE_POR_HITO: Record<EstadoPipeline, number> = {
  CUENTA_CREADA: 5,
  ACCESO_ACTIVADO: 15,
  CONFIGURACION_INICIADA: 30,
  PRIMER_PAQUETE_CARGADO: 50,
  PRIMERA_RUTA_DESPACHADA: 65,
  PRIMERA_ENTREGA_COMPLETADA: 80,
  CLIENTE_ACTIVO: 100,
};

export function rankHito(estado: string): number {
  const i = ESTADOS_PIPELINE.indexOf(estado as EstadoPipeline);
  return i >= 0 ? i : -1;
}

export function maxHito(a: EstadoPipeline, b: EstadoPipeline): EstadoPipeline {
  return rankHito(a) >= rankHito(b) ? a : b;
}

export function nextPaso(hito: EstadoPipeline): EstadoPipeline | null {
  const i = ESTADOS_PIPELINE.indexOf(hito);
  if (i < 0 || i >= ESTADOS_PIPELINE.length - 1) return null;
  return ESTADOS_PIPELINE[i + 1]!;
}

export type ConfiguracionSenal = "DEPOSITO" | "ZONA" | "CLIENTE" | "CHOFER";
