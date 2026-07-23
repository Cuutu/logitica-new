/** Parse código o URL de seguimiento → token limpio. */
export function parseTrackingInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const asUrl = trimmed.includes("://")
      ? new URL(trimmed)
      : trimmed.startsWith("tukit.app/") || trimmed.startsWith("www.tukit.app/")
        ? new URL(`https://${trimmed}`)
        : null;

    if (asUrl) {
      const match = asUrl.pathname.match(/\/seguimiento\/([^/?#]+)/i);
      if (match?.[1]) return sanitizeCodigo(decodeURIComponent(match[1]));
    }
  } catch {
    // no URL
  }

  const fromPath = trimmed.match(/seguimiento\/([^/?#\s]+)/i);
  if (fromPath?.[1]) return sanitizeCodigo(decodeURIComponent(fromPath[1]));

  return sanitizeCodigo(trimmed);
}

function sanitizeCodigo(value: string): string | null {
  const cleaned = value.trim().replace(/^#/, "").replace(/\s+/g, "");
  if (!cleaned || cleaned.length < 4 || cleaned.length > 64) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  return cleaned;
}
