import { describe, expect, it } from "vitest";
import {
  canTransitionPlatform,
  computePlatformTotals,
  filterElegiblesEnPeriodo,
  firstEntregadoByEnvio,
  importeCentavos,
  platformBillingKey,
  resolvePeriodoAr,
  TUKIT_PRECIO_POR_ENTREGA_ARS,
} from "@/lib/superadmin/platform-billing";
import {
  parseDateKeyAsArEndExclusive,
  parseDateKeyAsArStart,
} from "@/lib/timezone-ar";

describe("platform liquidacion — montos", () => {
  it("1. pedido entregado genera exactamente el precio de la logística ($40 default)", () => {
    expect(importeCentavos(1, 40)).toBe(4000);
    const t = computePlatformTotals(1, 40);
    expect(t.importeTotalNumber).toBe(40);
    expect(t.precioUnitarioNumber).toBe(TUKIT_PRECIO_POR_ENTREGA_ARS);
    expect(t.importeTotalString).toBe("40.00");
    expect(t.precioUnitarioString).toBe("40.00");
  });

  it("precio custom por logística", () => {
    const t = computePlatformTotals(2, 55);
    expect(t.importeTotalNumber).toBe(110);
    expect(t.precioUnitarioString).toBe("55.00");
  });

  it("7. totales se calculan en servidor (n × precio, sin float)", () => {
    const t = computePlatformTotals(3, 40);
    expect(t.cantidadEnvios).toBe(3);
    expect(t.importeTotalNumber).toBe(120);
    expect(importeCentavos(3, 40)).toBe(12000);
  });
});

describe("platform liquidacion — elegibilidad", () => {
  it("2. sin evento ENTREGADO no es elegible", () => {
    const first = firstEntregadoByEnvio([
      {
        envioId: "e1",
        estado: "EN_CAMINO",
        createdAt: new Date("2026-08-01T15:00:00.000Z"),
      },
    ]);
    expect(first.size).toBe(0);
  });

  it("3. varios ENTREGADO del mismo pedido cuentan una sola vez", () => {
    const first = firstEntregadoByEnvio([
      {
        id: "a",
        envioId: "e1",
        estado: "ENTREGADO",
        createdAt: new Date("2026-08-01T12:00:00.000Z"),
      },
      {
        id: "b",
        envioId: "e1",
        estado: "ENTREGADO",
        createdAt: new Date("2026-08-02T12:00:00.000Z"),
      },
    ]);
    expect(first.size).toBe(1);
    expect(first.get("e1")!.id).toBe("a");
  });

  it("4. pedido con billing activo no entra en otra liquidación vigente", () => {
    const rows = [
      {
        envioId: "e1",
        entregadoAt: new Date("2026-08-01T15:00:00.000Z"),
        logisticaId: "L1",
      },
    ];
    const elegibles = filterElegiblesEnPeriodo(rows, {
      logisticaId: "L1",
      periodoDesde: parseDateKeyAsArStart("2026-08-01"),
      periodoHastaExclusive: parseDateKeyAsArEndExclusive("2026-08-31"),
      envioIdsConBillingActivo: new Set(["e1"]),
    });
    expect(elegibles).toHaveLength(0);
  });

  it("5. liquidación anulada libera pedidos (billingKey null = disponible)", () => {
    const rows = [
      {
        envioId: "e1",
        entregadoAt: new Date("2026-08-01T15:00:00.000Z"),
        logisticaId: "L1",
      },
    ];
    const elegibles = filterElegiblesEnPeriodo(rows, {
      logisticaId: "L1",
      periodoDesde: parseDateKeyAsArStart("2026-08-01"),
      periodoHastaExclusive: parseDateKeyAsArEndExclusive("2026-08-31"),
      envioIdsConBillingActivo: new Set(), // post-anulación
    });
    expect(elegibles).toHaveLength(1);
  });

  it("9. logística no puede liquidar pedidos de otra", () => {
    const rows = [
      {
        envioId: "e1",
        entregadoAt: new Date("2026-08-01T15:00:00.000Z"),
        logisticaId: "L2",
      },
    ];
    const elegibles = filterElegiblesEnPeriodo(rows, {
      logisticaId: "L1",
      periodoDesde: parseDateKeyAsArStart("2026-08-01"),
      periodoHastaExclusive: parseDateKeyAsArEndExclusive("2026-08-31"),
      envioIdsConBillingActivo: new Set(),
    });
    expect(elegibles).toHaveLength(0);
  });
});

describe("platform liquidacion — estados", () => {
  it("6. pagada no puede editarse ni anularse", () => {
    expect(canTransitionPlatform("PAGADA", "ANULADA")).toBe(false);
    expect(canTransitionPlatform("PAGADA", "EMITIDA")).toBe(false);
    expect(canTransitionPlatform("BORRADOR", "EMITIDA")).toBe(true);
    expect(canTransitionPlatform("BORRADOR", "ANULADA")).toBe(true);
    expect(canTransitionPlatform("EMITIDA", "PAGADA")).toBe(true);
    expect(canTransitionPlatform("EMITIDA", "ANULADA")).toBe(true);
  });
});

describe("platform liquidacion — timezone AR", () => {
  it("8. rango de fechas inclusivo/exclusivo en AR", () => {
    const periodo = resolvePeriodoAr("2026-08-01", "2026-08-01");
    expect("error" in periodo).toBe(false);
    if ("error" in periodo) return;
    // 00:00 AR 1-ago = 03:00 UTC
    expect(periodo.periodoDesde.toISOString()).toBe("2026-08-01T03:00:00.000Z");
    // hasta exclusivo = 00:00 AR 2-ago
    expect(periodo.periodoHastaExclusive.toISOString()).toBe(
      "2026-08-02T03:00:00.000Z",
    );

    const midAr = new Date("2026-08-01T18:00:00-03:00");
    expect(midAr.getTime()).toBeGreaterThanOrEqual(
      periodo.periodoDesde.getTime(),
    );
    expect(midAr.getTime()).toBeLessThan(
      periodo.periodoHastaExclusive.getTime(),
    );
  });
});

describe("platform liquidacion — doble cobro", () => {
  it("10. billingKey única por envío bloquea segundo cobro concurrente", () => {
    const keyA = platformBillingKey("envio-1");
    const keyB = platformBillingKey("envio-1");
    expect(keyA).toBe(keyB);
    expect(keyA).toBe("platform:envio-1");

    // Simula unique index: segundo insert con misma key falla
    const activeKeys = new Set<string>();
    function tryClaim(envioId: string) {
      const key = platformBillingKey(envioId);
      if (activeKeys.has(key)) return { error: "unique_violation" as const };
      activeKeys.add(key);
      return { ok: true as const };
    }
    expect(tryClaim("envio-1")).toEqual({ ok: true });
    expect(tryClaim("envio-1")).toEqual({ error: "unique_violation" });
  });
});
