import { describe, expect, it } from "vitest";
import {
  claveContenido,
  detectarDuplicadosImport,
  limpiarPedido,
  normalizarTelefono,
  problemasDesdeLineas,
  problemasToCsv,
  problemaToLinea,
  type EnvioExistente,
  type FilaParaDuplicados,
} from "@/lib/import-duplicados";
import { parseSpreadsheetFile } from "@/lib/import-spreadsheet";

const NOW = new Date("2026-12-04T15:00:00.000Z");

function fila(
  idx: number,
  extra: Partial<FilaParaDuplicados> = {},
): FilaParaDuplicados {
  return {
    idx,
    fila: idx + 2,
    clienteId: "c1",
    destinatario: "Ana López",
    direccion: "Av. Corrientes 1234, CABA",
    telefono: "11 5555-1001",
    ...extra,
  };
}

function existente(extra: Partial<EnvioExistente> = {}): EnvioExistente {
  return {
    clienteId: "c1",
    externalId: null,
    destinatario: "Ana Lopez",
    direccion: "Av Corrientes 1234 CABA",
    telefono: "+54 9 11 5555 1001",
    createdAt: new Date("2026-12-02T15:00:00.000Z"),
    codigo: "cmabcdef12345678",
    ...extra,
  };
}

describe("normalización", () => {
  it("teléfono ignora prefijos +54 9", () => {
    expect(normalizarTelefono("+54 9 11 5555-1001")).toBe(
      normalizarTelefono("11 5555 1001"),
    );
  });

  it("contenido ignora acentos, mayúsculas y puntuación", () => {
    expect(
      claveContenido({
        destinatario: "ANA LÓPEZ",
        direccion: "Av. Corrientes 1234, CABA",
        telefono: "1155551001",
      }),
    ).toBe(
      claveContenido({
        destinatario: "ana lopez",
        direccion: "av corrientes 1234 caba",
        telefono: "11-5555-1001",
      }),
    );
  });

  it("pedido sin #", () => {
    expect(limpiarPedido(" #4521 ")).toBe("4521");
  });
});

describe("detectarDuplicadosImport", () => {
  it("sin coincidencias → nada", () => {
    expect(detectarDuplicadosImport([fila(0)], [], NOW).size).toBe(0);
  });

  it("repetido dentro del archivo: se importa el primero", () => {
    const d = detectarDuplicadosImport([fila(0), fila(1)], [], NOW);
    expect([...d.keys()]).toEqual([1]);
    expect(d.get(1)).toContain("fila 2");
  });

  it("mismo pedido dentro del archivo aunque cambie el resto", () => {
    const d = detectarDuplicadosImport(
      [
        fila(0, { pedido: "#100" }),
        fila(1, { pedido: "100", destinatario: "Otro", direccion: "Otra 1" }),
      ],
      [],
      NOW,
    );
    expect(d.get(1)).toContain("mismo pedido");
  });

  it("pedidos distintos → NO son duplicados aunque coincida destinatario/dirección", () => {
    const d = detectarDuplicadosImport(
      [fila(0, { pedido: "100" }), fila(1, { pedido: "101" })],
      [existente({ externalId: "99" })],
      NOW,
    );
    expect(d.size).toBe(0);
  });

  it("otro cliente → no es duplicado", () => {
    const d = detectarDuplicadosImport(
      [fila(0), fila(1, { clienteId: "c2" })],
      [existente({ clienteId: "c3" })],
      NOW,
    );
    expect(d.size).toBe(0);
  });

  it("contra existente: mismo pedido (sin límite de fecha)", () => {
    const d = detectarDuplicadosImport(
      [fila(0, { pedido: "#4521", destinatario: "X", direccion: "Y" })],
      [
        existente({
          externalId: "4521",
          createdAt: new Date("2025-01-01T00:00:00.000Z"),
        }),
      ],
      NOW,
    );
    expect(d.get(0)).toContain("pedido #4521");
    expect(d.get(0)).toContain("12345678");
  });

  it("contra existente: mismo destinatario+dirección+teléfono en 7 días", () => {
    const d = detectarDuplicadosImport([fila(0)], [existente()], NOW);
    expect(d.get(0)).toContain("Igual al envío");
  });

  it("contra existente: más de 7 días → no es duplicado", () => {
    const d = detectarDuplicadosImport(
      [fila(0)],
      [existente({ createdAt: new Date("2026-11-20T15:00:00.000Z") })],
      NOW,
    );
    expect(d.size).toBe(0);
  });

  it("teléfono distinto → no es duplicado", () => {
    const d = detectarDuplicadosImport(
      [fila(0, { telefono: "11 4444 0000" })],
      [existente()],
      NOW,
    );
    expect(d.size).toBe(0);
  });
});

describe("reporte de problemas", () => {
  it("líneas legacy → problemas", () => {
    expect(
      problemasDesdeLineas([
        "Fila 3: faltan destinatario o dirección\nFila 5: duplicado — igual a la fila 4",
        "algo raro",
      ]),
    ).toEqual([
      { fila: 3, tipo: "ERROR", motivo: "faltan destinatario o dirección" },
      { fila: 5, tipo: "DUPLICADO", motivo: "igual a la fila 4" },
      { fila: 0, tipo: "ERROR", motivo: "algo raro" },
    ]);
  });

  it("ida y vuelta línea ↔ problema", () => {
    const p = { fila: 7, tipo: "DUPLICADO" as const, motivo: "igual a la fila 3" };
    expect(problemasDesdeLineas([problemaToLinea(p)])).toEqual([p]);
  });

  it("CSV de errores: ordenado por fila, con encabezado y BOM", () => {
    const csv = problemasToCsv([
      { fila: 9, tipo: "ERROR", motivo: "falta cliente", destinatario: "B" },
      { fila: 4, tipo: "DUPLICADO", motivo: "igual a la fila 2; ojo" },
    ]);
    const lines = csv.replace(/^﻿/, "").split("\r\n");
    expect(lines[0]).toBe("Fila;Tipo;Motivo;Destinatario;Dirección;Teléfono;Pedido");
    expect(lines[1]).toBe('4;Duplicado;"igual a la fila 2; ojo";;;;');
    expect(lines[2]).toBe("9;Error;falta cliente;B;;;");
  });
});

describe("parseSpreadsheetFile: nº de fila y pedido", () => {
  it("respeta filas vacías y lee la columna pedido", async () => {
    const csv = [
      "destinatario,direccion,telefono,nro_pedido",
      "Ana,Calle 1,111,#100",
      "",
      "Beto,Calle 2,222,101",
    ].join("\n");
    const rows = await parseSpreadsheetFile(
      new File([csv], "x.csv", { type: "text/csv" }),
    );
    expect(rows.map((r) => [r.fila, r.destinatario, r.pedido])).toEqual([
      [2, "Ana", "#100"],
      [4, "Beto", "101"],
    ]);
  });

  it("línea sep= desplaza la numeración", async () => {
    const csv = ["sep=;", "destinatario;direccion", "Ana;Calle 1"].join("\n");
    const rows = await parseSpreadsheetFile(
      new File([csv], "x.csv", { type: "text/csv" }),
    );
    expect(rows[0]?.fila).toBe(3);
  });
});
