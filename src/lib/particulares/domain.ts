/** Clave del cliente interno "Envíos particulares" por logística. */
export const CLIENTE_SYSTEM_KEY_PARTICULARES = "PARTICULARES" as const;

export const CLIENTE_PARTICULARES_NOMBRE = "Envíos particulares";

export type MedioPagoEnvioValue =
  | "EFECTIVO"
  | "TRANSFERENCIA"
  | "MERCADO_PAGO"
  | "TARJETA"
  | "OTRO";

export type PagadorEnvioValue = "REMITENTE" | "DESTINATARIO";

export type EstadoCobroEnvioValue =
  | "PENDIENTE"
  | "COBRADO"
  | "ANULADO"
  | "REINTEGRADO";

export type TenedorFondosValue = "LOGISTICA" | "CHOFER";

/** Pesos enteros o con hasta 2 decimales → string Decimal seguro. */
export function normalizePrecioServicio(
  raw: unknown,
): { ok: true; value: number } | { ok: false; error: string } {
  const n =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw.replace(",", ".").trim())
        : NaN;
  if (!Number.isFinite(n) || n < 0) {
    return { ok: false, error: "Precio inválido" };
  }
  const cents = Math.round(n * 100);
  return { ok: true, value: cents / 100 };
}

/**
 * Sugerencia UI (no fuente de verdad).
 * Efectivo físico → chofer. MP/tarjeta logística → logística.
 * Transferencia: no inferir; default logística (cuenta empresa).
 */
export function suggestTenedorFondos(input: {
  medioPago: MedioPagoEnvioValue | null | undefined;
  cobradoPorChofer: boolean;
}): TenedorFondosValue {
  if (!input.cobradoPorChofer) return "LOGISTICA";
  if (input.medioPago === "EFECTIVO") return "CHOFER";
  if (
    input.medioPago === "MERCADO_PAGO" ||
    input.medioPago === "TARJETA"
  ) {
    return "LOGISTICA";
  }
  return "LOGISTICA";
}

/**
 * Quién quedó con los fondos. Chofer debe declarar explícito.
 * Solo CHOFER resta en liquidación.
 */
export function resolveTenedorFondos(input: {
  medioPago: MedioPagoEnvioValue | null | undefined;
  cobradoPorChofer: boolean;
  tenedorFondos?: string | null;
}): { ok: true; value: TenedorFondosValue } | { ok: false; error: string } {
  const raw = (input.tenedorFondos ?? "").trim().toUpperCase();
  if (raw === "LOGISTICA" || raw === "CHOFER") {
    return { ok: true, value: raw };
  }
  if (input.cobradoPorChofer) {
    return { ok: false, error: "Indicá quién quedó con el dinero" };
  }
  // Admin sin declarar → fondos en logística
  return { ok: true, value: "LOGISTICA" };
}

/**
 * @deprecated Usar resolveTenedorFondos. true ≈ tenedor CHOFER.
 */
export function computeRequiereRendicion(input: {
  medioPago: MedioPagoEnvioValue | null | undefined;
  cobradoPorChofer: boolean;
  tenedorFondos?: TenedorFondosValue | null;
}): boolean {
  if (input.tenedorFondos) return input.tenedorFondos === "CHOFER";
  return suggestTenedorFondos(input) === "CHOFER";
}

export function canTransitionEstadoCobro(
  from: EstadoCobroEnvioValue | null | undefined,
  to: EstadoCobroEnvioValue,
): boolean {
  const cur = from ?? "PENDIENTE";
  if (cur === "PENDIENTE" && (to === "COBRADO" || to === "ANULADO")) return true;
  if (cur === "COBRADO" && to === "REINTEGRADO") return true;
  return false;
}

export function normalizeTelefonoParticular(raw: string | undefined | null) {
  return (raw ?? "").trim();
}

export function validateParticularFields(input: {
  destinatario: string;
  telefono?: string | null;
  direccion: string;
  precioServicio: unknown;
  pagador?: string | null;
  medioPagoPrevisto?: string | null;
  remitenteNombre?: string | null;
  remitenteTelefono?: string | null;
  documentoDestinatario?: string | null;
  email?: string | null;
}) {
  const destinatario = input.destinatario.trim();
  const telefono = normalizeTelefonoParticular(input.telefono);
  const direccion = input.direccion.trim();
  const email = input.email?.trim() || null;
  const documento = input.documentoDestinatario?.trim() || null;

  if (!destinatario) return { error: "Nombre del destinatario es obligatorio" as const };
  if (!telefono) return { error: "Teléfono del destinatario es obligatorio" as const };
  if (!direccion) return { error: "Dirección de destino es obligatoria" as const };

  const precio = normalizePrecioServicio(input.precioServicio);
  if (!precio.ok) return { error: precio.error };

  const pagador = input.pagador as PagadorEnvioValue | undefined;
  if (pagador !== "REMITENTE" && pagador !== "DESTINATARIO") {
    return { error: "Quién paga es obligatorio" as const };
  }

  const medioRaw = input.medioPagoPrevisto?.trim() || null;
  const medios: MedioPagoEnvioValue[] = [
    "EFECTIVO",
    "TRANSFERENCIA",
    "MERCADO_PAGO",
    "TARJETA",
    "OTRO",
  ];
  const medioPagoPrevisto =
    medioRaw && medios.includes(medioRaw as MedioPagoEnvioValue)
      ? (medioRaw as MedioPagoEnvioValue)
      : null;

  let remitenteNombre: string | null = null;
  let remitenteTelefono: string | null = null;
  if (pagador === "REMITENTE") {
    remitenteNombre = input.remitenteNombre?.trim() || "";
    remitenteTelefono = normalizeTelefonoParticular(input.remitenteTelefono);
    if (!remitenteNombre) {
      return { error: "Nombre del remitente es obligatorio" as const };
    }
    if (!remitenteTelefono) {
      return { error: "Teléfono del remitente es obligatorio" as const };
    }
  }

  return {
    destinatario,
    telefono,
    direccion,
    email,
    documentoDestinatario: documento,
    precioServicio: precio.value,
    pagador,
    medioPagoPrevisto,
    remitenteNombre,
    remitenteTelefono,
    estadoCobro: "PENDIENTE" as const,
  };
}
