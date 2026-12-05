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
  /** Nº de pedido / id externo de la tienda (para detectar duplicados). */
  pedido?: string;
  /** Nº de fila en la planilla (1 = encabezado), para reportar errores. */
  fila?: number;
};

function normalizeHeader(h: string) {
  return h
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, "_");
}

/** Clave estable para matchear tienda/cliente (case + acentos + espacios). */
export function normalizeClienteKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "")
    .replace(/\s+/g, "");
}

function rowFromRecord(
  row: Record<string, string>,
  fila?: number,
): SpreadsheetEnvioRow {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const v = row[k]?.trim();
      if (v) return v;
    }
    return "";
  };

  return {
    destinatario: get(
      "destinatario",
      "nombre",
      "nombre_completo",
      "receptor",
      "cliente_final",
      "buyer",
      "comprador",
    ),
    telefono:
      get("telefono", "tel", "celular", "phone", "whatsapp", "mobile") ||
      undefined,
    email: get("email", "mail", "correo", "e_mail") || undefined,
    direccion: get(
      "direccion",
      "dirección",
      "address",
      "domicilio",
      "calle",
      "shipping_address",
      "direccion_envio",
    ),
    cliente:
      get("cliente", "tienda", "empresa", "seller", "vendedor", "shop") ||
      undefined,
    ventana_desde:
      get("ventana_desde", "desde", "hora_desde", "from", "inicio") || undefined,
    ventana_hasta:
      get("ventana_hasta", "hasta", "hora_hasta", "to", "fin") || undefined,
    pedido:
      get(
        "pedido",
        "numero_pedido",
        "numero_de_pedido",
        "nro_pedido",
        "nro_de_pedido",
        "n_pedido",
        "num_pedido",
        "id_pedido",
        "pedido_id",
        "orden_de_compra",
        "order",
        "order_id",
        "order_number",
        "external_id",
        "externalid",
      ) || undefined,
    ...(fila != null ? { fila } : {}),
  };
}

/**
 * `filaDe(i)` → nº de fila real en la planilla del record i (para reportar
 * errores); si no se pasa, encabezado en fila 1 y datos desde la 2.
 */
function recordsToRows(
  records: Record<string, string>[],
  filaDe: (i: number) => number | undefined = (i) => i + 2,
) {
  return records
    .map((r, i) => rowFromRecord(r, filaDe(i)))
    .filter((r) => r.destinatario || r.direccion);
}

function parseCsvText(text: string): SpreadsheetEnvioRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const sepLine = /^sep\s*=/i.test((lines[0] ?? "").trim());
  const cleaned = (sepLine ? lines.slice(1) : lines).join("\n");

  // 1\u00BA pasada (preview) solo para detectar el separador: con l\u00EDneas vac\u00EDas
  // la autodetecci\u00F3n de Papa falla.
  const delimiter = Papa.parse(cleaned, { preview: 20, skipEmptyLines: true })
    .meta.delimiter;

  // Sin skipEmptyLines: as\u00ED el \u00EDndice del record = fila real de la planilla
  // (las vac\u00EDas se descartan despu\u00E9s en recordsToRows).
  const result = Papa.parse<Record<string, string>>(cleaned, {
    header: true,
    delimiter,
    skipEmptyLines: false,
    transformHeader: normalizeHeader,
  });
  const offset = sepLine ? 3 : 2;
  return recordsToRows(result.data, (i) => i + offset);
}

/**
 * Repara CSV donde cada fila empieza con `"` mal puesto y traga columnas
 * (ej. pedidos_demo_10.csv).
 */
export function repairBrokenCsvText(text: string): string {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines.length < 2) return text;

  const header = lines[0] ?? "";
  const repaired = lines.slice(1).map((line) => {
    let L = line.trim();
    if (!L) return L;

    // Leading quote swallowed into first field: "a,b,c -> a,b,c
    if (L.startsWith('"') && /^"[^"]*,/.test(L)) {
      L = L.slice(1);
      if (L.endsWith('"') && !L.endsWith('""')) {
        L = L.slice(0, -1);
      }
    }

    // ""Calle 123, Barrio"" -> "Calle 123, Barrio"
    L = L.replace(/""([^"]+)""/g, '"$1"');
    return L;
  });

  return [header, ...repaired].join("\n");
}

function looksLikeBrokenCsvParse(rows: SpreadsheetEnvioRow[]): boolean {
  if (!rows.length) return true;
  const usable = rows.filter(
    (r) => r.destinatario?.trim() && r.direccion?.trim(),
  ).length;
  return usable / rows.length < 0.5;
}

export async function parseSpreadsheetFile(
  file: File,
): Promise<SpreadsheetEnvioRow[]> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv") || file.type === "text/csv") {
    const raw = await file.text();
    let rows = parseCsvText(raw);

    if (looksLikeBrokenCsvParse(rows)) {
      const repaired = repairBrokenCsvText(raw);
      const salvaged = parseCsvText(repaired);
      if (
        salvaged.filter((r) => r.destinatario?.trim() && r.direccion?.trim())
          .length >
        rows.filter((r) => r.destinatario?.trim() && r.direccion?.trim()).length
      ) {
        rows = salvaged;
      }
    }

    return rows;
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

    // sheet_to_json expone `__rowNum__` (0-based, no enumerable) por fila.
    return recordsToRows(normalized, (i) => {
      const n = (json[i] as { __rowNum__?: unknown } | undefined)?.__rowNum__;
      return typeof n === "number" ? n + 1 : i + 2;
    });
  }

  throw new Error("Formato no soportado. Usá .xlsx, .xls o .csv");
}

export const SPREADSHEET_COLUMNS_HINT =
  "columnas: destinatario, telefono, email, direccion, cliente, pedido (opcional), ventana_desde, ventana_hasta";

/** ¿La planilla ya tiene destinatario+dirección en la mayoría de filas? */
export function spreadsheetLooksUsable(
  rows: SpreadsheetEnvioRow[],
  _opts?: { requireCliente?: boolean },
): boolean {
  if (rows.length === 0) return false;
  const ok = rows.filter(
    (r) => r.destinatario?.trim() && r.direccion?.trim(),
  ).length;
  return ok / rows.length >= 0.7;
}

/** ¿Falta columna cliente en la mayoría de filas? */
export function spreadsheetMissingCliente(rows: SpreadsheetEnvioRow[]): boolean {
  if (!rows.length) return true;
  const withCliente = rows.filter((r) => r.cliente?.trim()).length;
  return withCliente / rows.length < 0.5;
}

/**
 * Nombres de tienda en la planilla que no matchean ningún cliente conocido.
 * Si hay unmatched, el admin debe elegir un cliente default.
 */
export function spreadsheetUnmatchedClientes(
  rows: SpreadsheetEnvioRow[],
  clientes: { id: string; nombre: string }[],
): string[] {
  const known = new Set(
    clientes.map((c) => normalizeClienteKey(c.nombre)).filter(Boolean),
  );
  const unmatched = new Set<string>();
  for (const row of rows) {
    const name = row.cliente?.trim();
    if (!name) continue;
    const key = normalizeClienteKey(name);
    if (!key || known.has(key)) continue;
    unmatched.add(name);
  }
  return [...unmatched];
}

/**
 * ¿Hace falta elegir cliente a mano? (falta columna o nombres sin match)
 */
export function spreadsheetNeedsClienteSelect(
  rows: SpreadsheetEnvioRow[],
  clientes: { id: string; nombre: string }[],
): boolean {
  if (!rows.length) return true;
  if (spreadsheetMissingCliente(rows)) return true;
  return spreadsheetUnmatchedClientes(rows, clientes).length > 0;
}

/**
 * Texto para IA: header + primeras N filas (no el archivo entero).
 */
export async function spreadsheetFileToText(
  file: File,
  maxRows = 30,
): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv") || file.type === "text/csv") {
    let text = await file.text();
    if (looksLikeBrokenCsvParse(parseCsvText(text))) {
      text = repairBrokenCsvText(text);
    }
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
    const header = lines[0] ?? "";
    const body = lines.slice(1).filter((l) => l.trim()).slice(0, maxRows);
    return [header, ...body].join("\n").slice(0, 40_000);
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
    if (!sheet) return "";
    const csv = XLSX.utils.sheet_to_csv(sheet);
    const lines = csv.split(/\r?\n/);
    const header = lines[0] ?? "";
    const body = lines.slice(1).filter((l) => l.trim()).slice(0, maxRows);
    return [header, ...body].join("\n").slice(0, 40_000);
  }

  throw new Error("Formato no soportado. Usá .xlsx, .xls o .csv");
}
