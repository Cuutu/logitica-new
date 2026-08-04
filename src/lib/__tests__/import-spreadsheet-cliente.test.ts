import { describe, expect, it } from "vitest";
import {
  normalizeClienteKey,
  spreadsheetMissingCliente,
  spreadsheetNeedsClienteSelect,
  spreadsheetUnmatchedClientes,
  type SpreadsheetEnvioRow,
} from "@/lib/import-spreadsheet";

describe("normalizeClienteKey", () => {
  it("iguala case y espacios", () => {
    expect(normalizeClienteKey("TiendaDemo")).toBe("tiendademo");
    expect(normalizeClienteKey("tiendademo")).toBe("tiendademo");
    expect(normalizeClienteKey("Tienda Demo")).toBe("tiendademo");
  });

  it("saca acentos", () => {
    expect(normalizeClienteKey("Café Norte")).toBe("cafenorte");
  });
});

describe("spreadsheetUnmatchedClientes", () => {
  const clientes = [
    { id: "1", nombre: "TiendaDemo" },
    { id: "2", nombre: "Otra" },
  ];

  it("no marca match case-insensitive", () => {
    const rows: SpreadsheetEnvioRow[] = [
      {
        destinatario: "A",
        direccion: "Calle 1",
        cliente: "tiendademo",
      },
    ];
    expect(spreadsheetUnmatchedClientes(rows, clientes)).toEqual([]);
    expect(spreadsheetNeedsClienteSelect(rows, clientes)).toBe(false);
  });

  it("detecta sin match y pide select", () => {
    const rows: SpreadsheetEnvioRow[] = [
      {
        destinatario: "A",
        direccion: "Calle 1",
        cliente: "Tienda Fantasma",
      },
    ];
    expect(spreadsheetUnmatchedClientes(rows, clientes)).toEqual([
      "Tienda Fantasma",
    ]);
    expect(spreadsheetNeedsClienteSelect(rows, clientes)).toBe(true);
  });

  it("pide select si falta columna", () => {
    const rows: SpreadsheetEnvioRow[] = [
      { destinatario: "A", direccion: "Calle 1" },
    ];
    expect(spreadsheetMissingCliente(rows)).toBe(true);
    expect(spreadsheetNeedsClienteSelect(rows, clientes)).toBe(true);
  });
});
