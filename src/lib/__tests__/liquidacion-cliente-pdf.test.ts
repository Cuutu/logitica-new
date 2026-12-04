import { describe, expect, it } from "vitest";
import {
  buildLiquidacionClientePdf,
  winAnsi,
} from "@/lib/liquidaciones/cliente-pdf";

describe("winAnsi", () => {
  it("conserva acentos, ñ y signos WinAnsi", () => {
    expect(winAnsi("Período — Ñandú “x” €")).toBe("Período — Ñandú “x” €");
  });

  it("reemplaza caracteres que Helvetica no puede codificar", () => {
    expect(winAnsi("A → B 🚚")).toBe("A ? B ?");
  });
});

describe("buildLiquidacionClientePdf", () => {
  it("genera el PDF con desglose por zona y textos con caracteres raros", async () => {
    const bytes = await buildLiquidacionClientePdf({
      id: "cmx91anr0000004lbr9undcfy",
      clienteNombre: "Tienda → Norte 🚚",
      periodoDesde: new Date("2026-11-01T03:00:00Z"),
      periodoHasta: new Date("2026-11-30T03:00:00Z"),
      estado: "CERRADA",
      entregas: 10,
      fallidos: 1,
      tarifaUnit: 1500,
      total: 15000,
      notas: "Pago → transferencia ✅",
      cerradaAt: new Date("2026-12-01T12:00:00Z"),
      pagadaAt: null,
      porZona: [{ zonaNombre: "Cordón 1", cantidad: 10, subtotal: 15000 }],
    });
    expect(bytes.byteLength).toBeGreaterThan(500);
  });
});
