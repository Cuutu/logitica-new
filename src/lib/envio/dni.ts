/** Documento argentino: 7 u 8 dígitos (acepta puntos/espacios al tipear). */
export function parseDni(
  value: string,
): { ok: true; dni: string; last4: string } | { ok: false; error: string } {
  const normalized = value.replace(/\D/g, "");
  if (!/^\d{7,8}$/.test(normalized)) {
    return { ok: false, error: "Documento inválido (7 u 8 dígitos)" };
  }
  return { ok: true, dni: normalized, last4: normalized.slice(-4) };
}
