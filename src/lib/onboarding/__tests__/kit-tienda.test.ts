import { describe, expect, it } from "vitest";
import {
  GUIAS_KIT,
  GUIAS_TIENDA,
  GUIA_TIENDA_IMPORTAR_PATH,
  PLANTILLA_CSV_PATH,
  PLANTILLA_TIENDA_CSV_EJEMPLO,
  PLANTILLA_TIENDA_CSV_HEADERS,
  PLANTILLA_TIENDA_CSV_PATH,
  buildPlantillaEnviosCsv,
  buildPlantillaEnviosTiendaCsv,
  guiaAyudaBySlug,
  plantillaTiendaCsvUrl,
  todosLosSlugsAyuda,
} from "@/lib/onboarding/kit";
import { parseSpreadsheetFile } from "@/lib/import-spreadsheet";

describe("plantilla de importación para tiendas", () => {
  it("mismo formato que la del panel (BOM, sep=;, CRLF) pero sin columna cliente", () => {
    const csv = buildPlantillaEnviosTiendaCsv();
    expect(csv.startsWith("﻿sep=;\r\n")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);

    const header = csv.split("\r\n")[1];
    expect(header).toBe(
      "destinatario;telefono;email;direccion;pedido;ventana_desde;ventana_hasta",
    );
    expect(PLANTILLA_TIENDA_CSV_HEADERS).not.toContain("cliente");
    expect(csv.toLowerCase()).not.toContain(";cliente");

    // La del panel sigue igual (con cliente)
    expect(buildPlantillaEnviosCsv().split("\r\n")[1]).toContain("cliente");
  });

  it("el importador lee las 6 filas de ejemplo sin cliente", async () => {
    const csv = buildPlantillaEnviosTiendaCsv();
    const rows = await parseSpreadsheetFile(
      new File([csv], "tukit-plantilla-envios-tienda.csv", { type: "text/csv" }),
    );
    expect(PLANTILLA_TIENDA_CSV_EJEMPLO).toHaveLength(6);
    expect(rows).toHaveLength(6);
    for (const row of rows) {
      expect(row.destinatario).toBeTruthy();
      expect(row.direccion).toBeTruthy();
      expect(row.cliente).toBeUndefined();
    }
    expect(rows[0]).toMatchObject({
      destinatario: "Ana Lopez",
      telefono: "11-5555-1001",
      email: "ana.lopez@ejemplo.com",
      pedido: "1001",
      ventana_desde: "10:00",
      ventana_hasta: "14:00",
    });
    expect(rows[2]!.ventana_desde).toBeUndefined();
  });

  it("expone paths para el diálogo de importación del portal", () => {
    expect(PLANTILLA_TIENDA_CSV_PATH).toBe("/ayuda/plantilla-envios-tienda.csv");
    expect(PLANTILLA_TIENDA_CSV_PATH).not.toBe(PLANTILLA_CSV_PATH);
    expect(plantillaTiendaCsvUrl().endsWith(PLANTILLA_TIENDA_CSV_PATH)).toBe(true);
    expect(GUIA_TIENDA_IMPORTAR_PATH).toBe("/ayuda/tienda-importar-excel");
    expect(guiaAyudaBySlug("tienda-importar-excel")?.audiencia).toBe("tienda");
  });
});

describe("guías para tiendas", () => {
  it("cubren carga manual, Excel, integraciones, seguimiento y facturación", () => {
    expect(GUIAS_TIENDA.map((g) => g.slug)).toEqual([
      "tienda-cargar-envio",
      "tienda-importar-excel",
      "tienda-conectar-tienda",
      "tienda-seguimiento",
      "tienda-facturacion",
    ]);
    for (const g of GUIAS_TIENDA) {
      expect(g.pasos.length).toBeGreaterThanOrEqual(3);
      expect(g.ctaHref.startsWith("/cliente")).toBe(true);
      // Sin capturas del panel admin
      expect(g.pasos.every((p) => !p.imagen)).toBe(true);
    }
  });

  it("la guía de importar Excel de tiendas no pide columna cliente", () => {
    const guia = GUIAS_TIENDA.find((g) => g.slug === "tienda-importar-excel")!;
    const texto = guia.pasos.map((p) => p.texto).join(" ");
    expect(texto).not.toMatch(/columnas:[^.]*cliente/i);
    expect(texto).not.toMatch(/coincidir con uno ya creado/i);
    expect(guia.pasos.some((p) => p.ctaHref === PLANTILLA_TIENDA_CSV_PATH)).toBe(
      true,
    );
  });

  it("slugs únicos entre logísticas y tiendas; siguiente dentro del mismo recorrido", () => {
    const slugs = todosLosSlugsAyuda();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toHaveLength(GUIAS_KIT.length + GUIAS_TIENDA.length);

    expect(guiaAyudaBySlug("cargar-envios")).toMatchObject({
      audiencia: "logistica",
      siguiente: { slug: "importar-csv" },
    });
    expect(guiaAyudaBySlug("tienda-cargar-envio")).toMatchObject({
      audiencia: "tienda",
      siguiente: { slug: "tienda-importar-excel" },
    });
    expect(guiaAyudaBySlug("tienda-facturacion")?.siguiente).toBeNull();
    expect(guiaAyudaBySlug("despues-primera-entrega")?.siguiente).toBeNull();
    expect(guiaAyudaBySlug("no-existe")).toBeNull();
  });
});
