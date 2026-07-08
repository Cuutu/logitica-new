export function isLogisticaOperativa(activa: boolean | undefined | null) {
  return activa !== false;
}

export function logisticaInactivaMessage(nombre?: string) {
  return nombre
    ? `La logística "${nombre}" está desactivada. Contactá al administrador de la plataforma.`
    : "Tu logística está desactivada. Contactá al administrador de la plataforma.";
}
