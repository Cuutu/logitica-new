import { describe, expect, it } from "vitest";
import {
  GUIAS_KIT,
  guiaParaRegla,
  enlaceAbsolutoParaRegla,
  whatsappShareUrl,
  plantillaCsvUrl,
  siguienteGuia,
  buildPlantillaEnviosCsv,
  PLANTILLA_CSV_EJEMPLO,
  PLANTILLA_CSV_HEADERS,
  labelCapturas,
  AYUDA_SOPORTE_URL,
} from "@/lib/onboarding/kit";
import { parseSpreadsheetFile } from "@/lib/import-spreadsheet";
import { buildMensaje } from "@/lib/onboarding/messages";

describe("kit de activación", () => {
  it("tiene 5 guías con pasos e imágenes", () => {
    expect(GUIAS_KIT).toHaveLength(5);
    for (const g of GUIAS_KIT) {
      expect(g.pasos.length).toBeGreaterThanOrEqual(3);
      expect(g.slug.length).toBeGreaterThan(0);
      expect(g.pasos.some((p) => Boolean(p.imagen))).toBe(true);
      expect(g.cover?.startsWith("/ayuda/")).toBe(true);
    }
  });

  it("no repite la misma captura entre guías distintas", () => {
    const seen = new Map<string, string>();
    for (const g of GUIAS_KIT) {
      for (const p of g.pasos) {
        if (!p.imagen) continue;
        const prev = seen.get(p.imagen);
        expect(
          prev,
          `${p.imagen} repetida en ${prev} y ${g.slug}`,
        ).toBeUndefined();
        seen.set(p.imagen, g.slug);
      }
    }
  });

  it("siguienteGuia avanza el kit y null al final", () => {
    expect(siguienteGuia("primer-ingreso")?.slug).toBe("cargar-envios");
    expect(siguienteGuia("despues-primera-entrega")).toBeNull();
  });

  it("mapea reglas a guías", () => {
    expect(guiaParaRegla("SIN_LOGIN")).toBe("primer-ingreso");
    expect(guiaParaRegla("CSV_ERROR")).toBe("importar-csv");
    expect(guiaParaRegla("SIN_CHOFER_O_RUTA")).toBe("chofer-y-ruta");
  });

  it("mensajes incluyen link de guía", () => {
    const msg = buildMensaje("SIN_LOGIN", {
      nombreAdmin: "Franco",
      nombreLogistica: "Demo",
      pasoPendiente: null,
      cantidadPaquetes: 0,
      nombreResponsableTukit: null,
      enlaceRelativo: enlaceAbsolutoParaRegla("SIN_LOGIN"),
    });
    expect(msg).toContain("/ayuda/primer-ingreso");
    expect(msg).toContain("Franco");
  });

  it("CSV error menciona plantilla", () => {
    const msg = buildMensaje("CSV_ERROR", {
      nombreAdmin: "Franco",
      nombreLogistica: "Demo",
      pasoPendiente: null,
      cantidadPaquetes: 0,
      nombreResponsableTukit: null,
      enlaceRelativo: enlaceAbsolutoParaRegla("CSV_ERROR"),
    });
    expect(msg).toContain(plantillaCsvUrl());
  });

  it("whatsapp share arma URL con texto", () => {
    const url = whatsappShareUrl("Hola Franco");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Hola Franco");
  });

  it("labelCapturas respeta singular/plural", () => {
    expect(labelCapturas(0)).toBe("0 capturas");
    expect(labelCapturas(1)).toBe("1 captura");
    expect(labelCapturas(2)).toBe("2 capturas");
  });

  it("primer-ingreso tiene CTA de soporte centralizado", () => {
    const guia = GUIAS_KIT.find((g) => g.slug === "primer-ingreso");
    const ayuda = guia?.pasos.find((p) => p.titulo === "¿No podés ingresar?");
    expect(ayuda?.ctaLabel).toBe("Contactar soporte");
    expect(ayuda?.ctaHref).toBe(AYUDA_SOPORTE_URL);
    expect(AYUDA_SOPORTE_URL).toContain("wa.me");
  });

  it("cargar-envios resume copy actualizado", () => {
    const guia = GUIAS_KIT.find((g) => g.slug === "cargar-envios");
    expect(guia?.resumen).toContain("primer cliente");
    expect(guia?.resumen).toContain("captura");
  });

  it("plantilla CSV tiene BOM, sep=; y 6 ejemplos importables", async () => {
    const csv = buildPlantillaEnviosCsv();
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("sep=;");
    expect(PLANTILLA_CSV_EJEMPLO).toHaveLength(6);
    expect(PLANTILLA_CSV_HEADERS).toContain("destinatario");

    const file = new File([csv], "tukit-plantilla-envios.csv", {
      type: "text/csv",
    });
    const rows = await parseSpreadsheetFile(file);
    expect(rows).toHaveLength(6);
    expect(rows[0]?.destinatario).toBe("Ana Lopez");
    expect(rows[0]?.telefono).toBe("11-5555-1001");
    expect(rows[0]?.ventana_desde).toBe("10:00");
    expect(rows[3]?.ventana_desde).toBeUndefined();
  });
});
