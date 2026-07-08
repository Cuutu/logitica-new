import Papa from "papaparse";
import * as XLSX from "xlsx";

export type SpreadsheetEnvioRow = {
  destinatario: string;
  telefono?: string;
  email?: string;
  direccion: string;
  cliente?: string;
  ventana_desde?: string;
  ventana_hasta?: string;
};

function normalizeHeader(h: string) {
  return h
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, "_");
}

function rowFromRecord(row: Record<string, string>): SpreadsheetEnvioRow {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const v = row[k]?.trim();
      if (v) return v;
    }
    return "";
  };

  return {
    destinatario: get("destinatario", "nombre", "cliente_final"),
    telefono: get("telefono", "tel", "celular", "phone") || undefined,
    email: get("email", "mail", "correo") || undefined,
    direccion: get("direccion", "dirección", "address", "domicilio"),
    cliente: get("cliente", "tienda", "empresa") || undefined,
    ventana_desde: get("ventana_desde", "desde") || undefined,
    ventana_hasta: get("ventana_hasta", "hasta") || undefined,
  };
}

function recordsToRows(records: Record<string, string>[]) {
  return records.map(rowFromRecord).filter((r) => r.destinatario || r.direccion);
}

export async function parseSpreadsheetFile(
  file: File,
): Promise<SpreadsheetEnvioRow[]> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv") || file.type === "text/csv") {
    const text = await file.text();
    const result = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: normalizeHeader,
    });
    return recordsToRows(result.data);
  }

  if (
    name.endsWith(".xlsx") ||
    name.endsWith(".xls") ||
    file.type.includes("spreadsheet") ||
    file.type.includes("excel")
  ) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    if (!sheet) return [];

    const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, {
      defval: "",
      raw: false,
    });

    const normalized = json.map((row) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        out[normalizeHeader(String(k))] = String(v ?? "").trim();
      }
      return out;
    });

    return recordsToRows(normalized);
  }

  throw new Error("Formato no soportado. Usá .xlsx, .xls o .csv");
}

export const SPREADSHEET_COLUMNS_HINT =
  "destinatario, telefono, email, direccion, cliente (solo admin)";
