/**
 * CSV pensado para Excel en Argentina / LatAm:
 * - Separador `;` (coma = decimal regional → Excel mete todo en 1 columna)
 * - BOM UTF-8 (tildes / ñ)
 * - CRLF (Windows)
 */

const BOM = "\uFEFF";
const DELIMITER = ";";
const NEWLINE = "\r\n";

export function escapeCsvCell(value: unknown): string {
  if (value == null) return "";
  let s = String(value);

  // Evita que Excel interprete fórmulas
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }

  if (
    s.includes(DELIMITER) ||
    s.includes('"') ||
    s.includes("\n") ||
    s.includes("\r")
  ) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Fecha/hora AR: DD-MM-YYYY HH:mm */
export function formatCsvDate(date: Date | null | undefined): string {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("day")}-${get("month")}-${get("year")} ${hour}:${get("minute")}`;
}

/** Solo fecha AR: DD-MM-YYYY */
export function formatCsvDateOnly(date: Date | null | undefined): string {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}-${get("month")}-${get("year")}`;
}

/** Arma CSV listo para descargar / Excel. */
export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(DELIMITER),
    ...rows.map((row) => row.map(escapeCsvCell).join(DELIMITER)),
  ];
  return BOM + lines.join(NEWLINE);
}

export function csvResponse(csv: string, filename: string) {
  return {
    body: csv,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  };
}
