/**
 * Política de eliminación de logística (pura, testeable).
 */

export type LogisticaDependencyCounts = {
  clientes: number;
  choferes: number;
  users: number;
  envios: number;
  rutas: number;
  paradas: number;
  eventos: number;
  evidencias: number;
  integraciones: number;
  liquidacionesChofer: number;
  liquidacionesCliente: number;
  liquidacionesPlatform: number;
  liquidacionesPlatformBorrador: number;
  liquidacionesPlatformEmitidas: number;
  liquidacionesPlatformPagadas: number;
  liquidacionesPlatformAnuladas: number;
  zonas: number;
  asignacionReglas: number;
  invitaciones: number;
  sensitiveLogs: number;
};

export type DeleteLogisticaDecision =
  | {
      allowed: true;
      mode: "empty" | "operational";
      reason?: undefined;
    }
  | {
      allowed: false;
      mode: "blocked";
      reason: "EMITIDA" | "PAGADA" | "BORRADOR" | "NOT_FOUND";
      message: string;
    };

export function evaluateDeleteLogistica(
  counts: LogisticaDependencyCounts | null,
): DeleteLogisticaDecision {
  if (!counts) {
    return {
      allowed: false,
      mode: "blocked",
      reason: "NOT_FOUND",
      message: "Logística no encontrada",
    };
  }

  if (counts.liquidacionesPlatformEmitidas > 0) {
    return {
      allowed: false,
      mode: "blocked",
      reason: "EMITIDA",
      message:
        "No se puede eliminar: hay liquidaciones de plataforma EMITIDAS. Desactivá la logística o esperá a resolver esas liquidaciones.",
    };
  }

  if (counts.liquidacionesPlatformPagadas > 0) {
    return {
      allowed: false,
      mode: "blocked",
      reason: "PAGADA",
      message:
        "No se puede eliminar: hay liquidaciones de plataforma PAGADAS (registros contables protegidos). Podés desactivar la logística.",
    };
  }

  if (counts.liquidacionesPlatformBorrador > 0) {
    return {
      allowed: false,
      mode: "blocked",
      reason: "BORRADOR",
      message:
        "Hay liquidaciones de plataforma en BORRADOR. Anulalas explícitamente antes de eliminar.",
    };
  }

  const hasOperational =
    counts.envios > 0 ||
    counts.rutas > 0 ||
    counts.clientes > 0 ||
    counts.choferes > 0 ||
    counts.liquidacionesChofer > 0 ||
    counts.liquidacionesCliente > 0 ||
    counts.liquidacionesPlatformAnuladas > 0 ||
    counts.evidencias > 0 ||
    counts.integraciones > 0;

  return {
    allowed: true,
    mode: hasOperational ? "operational" : "empty",
  };
}

/** Confirmación reforzada del modal (cliente + revalidada en servidor). */
export function canConfirmHardDelete(input: {
  logisticaNombre: string;
  typedName: string;
  acceptedIrreversible: boolean;
}): boolean {
  return (
    input.acceptedIrreversible &&
    input.typedName.trim() === input.logisticaNombre.trim()
  );
}

/** Breakpoints mobile usados en verificación visual/documentación. */
export const SUPERADMIN_MOBILE_WIDTHS = [320, 375, 390, 430] as const;
export const SUPERADMIN_DESKTOP_WIDTHS = [768, 1024, 1440] as const;
