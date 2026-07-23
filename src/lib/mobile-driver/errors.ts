export type MobileDriverErrorCode =
  | "AUTH_INVALID"
  | "AUTH_EXPIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "INVALID_ROUTE_STATE"
  | "OPEN_STOPS"
  | "ACTIVE_ROUTE_EXISTS"
  | "VERSION_CONFLICT"
  | "IDEMPOTENCY_CONFLICT";

const DEFAULT_MESSAGES: Record<MobileDriverErrorCode, string> = {
  AUTH_INVALID: "Credenciales inválidas",
  AUTH_EXPIRED: "Sesión inválida o vencida",
  FORBIDDEN: "No autorizado",
  NOT_FOUND: "Recurso no encontrado",
  INVALID_INPUT: "Solicitud inválida",
  INVALID_ROUTE_STATE: "La ruta no admite esta operación",
  OPEN_STOPS: "La ruta tiene paradas pendientes",
  ACTIVE_ROUTE_EXISTS: "Ya existe otra ruta activa",
  VERSION_CONFLICT: "La ruta fue modificada; actualizá la jornada",
  IDEMPOTENCY_CONFLICT: "El identificador de operación ya fue utilizado",
};

const STATUS_BY_CODE: Record<MobileDriverErrorCode, number> = {
  AUTH_INVALID: 401,
  AUTH_EXPIRED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_INPUT: 400,
  INVALID_ROUTE_STATE: 409,
  OPEN_STOPS: 409,
  ACTIVE_ROUTE_EXISTS: 409,
  VERSION_CONFLICT: 409,
  IDEMPOTENCY_CONFLICT: 409,
};

export class MobileDriverError extends Error {
  readonly code: MobileDriverErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: MobileDriverErrorCode,
    options?: {
      message?: string;
      details?: Record<string, unknown>;
    },
  ) {
    super(options?.message ?? DEFAULT_MESSAGES[code]);
    this.name = "MobileDriverError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = options?.details;
  }
}

export function asMobileDriverError(error: unknown) {
  if (error instanceof MobileDriverError) return error;
  return new MobileDriverError("INVALID_INPUT", {
    message: "No se pudo procesar la solicitud",
  });
}
