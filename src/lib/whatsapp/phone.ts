/** Normaliza teléfono AR a dígitos E.164 sin + (ej. 5491123456789). */
export function normalizeWhatsAppPhone(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;

  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) digits = digits.slice(2);

  if (digits.startsWith("54")) {
    // +54 11… sin el 9 móvil → insertar 9 (5411… → 54911…)
    if (!digits.startsWith("549") && digits.length >= 12) {
      digits = `549${digits.slice(2)}`;
    }
    return digits.startsWith("549") && digits.length >= 12 ? digits : null;
  }

  if (digits.startsWith("0")) digits = digits.slice(1);

  // 11 15 xxxx xxxx → 11 xxxx xxxx
  digits = digits.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2");

  if (digits.length === 10 || digits.length === 11) {
    return `549${digits}`;
  }

  if (digits.length >= 12) {
    return `54${digits}`;
  }

  return null;
}

/** Variante sin 9 móvil — Meta sandbox a veces whitelistea 5411… en vez de 54911… */
export function argentinaAlternateTo(to: string): string | null {
  if (to.startsWith("549") && to.length >= 12) {
    return `54${to.slice(3)}`;
  }
  return null;
}

export function isRecipientNotAllowed(code?: number, error?: string) {
  return (
    code === 131030 ||
    /131030/.test(error ?? "") ||
    /not in allowed list/i.test(error ?? "") ||
    /recipient.*not.*valid/i.test(error ?? "") ||
    /no autorizado/i.test(error ?? "")
  );
}

/** Formatos posibles para sandbox Meta (549 vs 5411). */
export function getWhatsAppTestCandidates(raw: string): string[] {
  const digits = raw.replace(/\D/g, "");
  const primary = normalizeWhatsAppPhone(raw);
  const seen = new Set<string>();
  const out: string[] = [];

  function add(value: string | null | undefined) {
    if (!value || !/^\d{10,}$/.test(value) || seen.has(value)) return;
    seen.add(value);
    out.push(value);
  }

  add(primary);
  if (primary) add(argentinaAlternateTo(primary));
  add(digits);
  if (digits.startsWith("549")) add(`54${digits.slice(3)}`);
  if (digits.startsWith("54") && !digits.startsWith("549") && digits.length >= 12) {
    add(`549${digits.slice(2)}`);
  }

  return out;
}
