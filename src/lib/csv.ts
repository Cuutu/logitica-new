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
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Solo fecha AR: DD-MM-YYYY */
export function formatCsvDateOnly(date: Date | null | undefined): string {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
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
