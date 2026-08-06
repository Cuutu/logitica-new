import { describe, expect, it } from "vitest";
import {
  resolveTenedorFondos,
  computeRequiereRendicion,
} from "@/lib/particulares/domain";

/** Mirror of exclusion rule: rutas en lineas no vuelven a liquidarse. */
function filterRutasElegibles(rutaIds: string[], yaLiquidadas: string[]) {
  const set = new Set(yaLiquidadas);
  return rutaIds.filter((id) => !set.has(id));
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function calcSaldo(input: {
  totalEntregas: number;
  totalCobrosRetenidos: number;
  ajustes: number;
}) {
  return round2(
    input.totalEntregas - input.totalCobrosRetenidos + input.ajustes,
  );
}

function resolveSaldoDireccion(saldo: number) {
  if (saldo > 0) return "PAGAR_CHOFER" as const;
  if (saldo < 0) return "DEVOLVER_LOGISTICA" as const;
  return "COMPENSADA" as const;
}

function normalizeGastosExtras(
  raw: unknown,
): { titulo: string; monto: number }[] | { error: string } {
  if (raw == null) return [];
  if (!Array.isArray(raw)) return { error: "Gastos extras inválidos" };
  const out: { titulo: string; monto: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { error: "Gasto extra inválido" };
    }
    const titulo = String((item as { titulo?: unknown }).titulo ?? "").trim();
    const monto = Number((item as { monto?: unknown }).monto);
    if (!titulo) return { error: "Cada ajuste necesita un título / motivo" };
    if (!Number.isFinite(monto) || monto === 0) {
      return { error: "Cada ajuste necesita un monto distinto de 0" };
    }
    out.push({ titulo, monto: round2(monto) });
  }
  return out;
}

/** Cobro retenido elegible: tenedor CHOFER + sin liquidación + cobrado vigente. */
function cobroElegible(c: {
  tenedorFondos: "CHOFER" | "LOGISTICA" | null;
  liquidacionId: string | null;
  estadoNuevo: string;
  estadoCobroEnvio: string;
  choferId: string;
  logisticaId: string;
  targetChoferId: string;
  targetLogisticaId: string;
}) {
  return (
    c.tenedorFondos === "CHOFER" &&
    c.liquidacionId == null &&
    c.estadoNuevo === "COBRADO" &&
    c.estadoCobroEnvio === "COBRADO" &&
    c.choferId === c.targetChoferId &&
    c.logisticaId === c.targetLogisticaId
  );
}

describe("chofer liquidacion rutas elegibles", () => {
  it("excluye rutas ya liquidadas", () => {
    expect(filterRutasElegibles(["a", "b", "c"], ["b"])).toEqual(["a", "c"]);
  });

  it("deja todas si no hay liquidadas", () => {
    expect(filterRutasElegibles(["a", "b"], [])).toEqual(["a", "b"]);
  });
});

describe("saldo liquidación chofer (cobros retenidos)", () => {
  it("1. entrega suma a favor del chofer", () => {
    const saldo = calcSaldo({
      totalEntregas: 30000,
      totalCobrosRetenidos: 0,
      ajustes: 0,
    });
    expect(saldo).toBe(30000);
    expect(resolveSaldoDireccion(saldo)).toBe("PAGAR_CHOFER");
  });

  it("2. efectivo retenido por chofer resta", () => {
    expect(
      calcSaldo({
        totalEntregas: 30000,
        totalCobrosRetenidos: 8000,
        ajustes: 0,
      }),
    ).toBe(22000);
  });

  it("3. transferencia a logística no resta (tenedor LOGISTICA)", () => {
    const t = resolveTenedorFondos({
      medioPago: "TRANSFERENCIA",
      cobradoPorChofer: true,
      tenedorFondos: "LOGISTICA",
    });
    expect(t.ok && t.value).toBe("LOGISTICA");
    expect(
      cobroElegible({
        tenedorFondos: "LOGISTICA",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "COBRADO",
        choferId: "c1",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("4. transferencia cuenta personal chofer sí resta", () => {
    const t = resolveTenedorFondos({
      medioPago: "TRANSFERENCIA",
      cobradoPorChofer: true,
      tenedorFondos: "CHOFER",
    });
    expect(t.ok && t.value).toBe("CHOFER");
    expect(
      computeRequiereRendicion({
        cobradoPorChofer: true,
        medioPago: "TRANSFERENCIA",
        tenedorFondos: "CHOFER",
      }),
    ).toBe(true);
  });

  it("5. cobro no se descuenta dos veces (ya tiene liquidacionId)", () => {
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: "liq-1",
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "COBRADO",
        choferId: "c1",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("6. cobro otra logística no entra", () => {
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "COBRADO",
        choferId: "c1",
        logisticaId: "otra",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("7. cobro otro chofer no entra", () => {
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "COBRADO",
        choferId: "otro",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("8. anulación libera cobro (liquidacionId → null vuelve elegible)", () => {
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "COBRADO",
        choferId: "c1",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(true);
  });

  it("9. cobro anulado/reintegrado no entra", () => {
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "ANULADO",
        choferId: "c1",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
    expect(
      cobroElegible({
        tenedorFondos: "CHOFER",
        liquidacionId: null,
        estadoNuevo: "COBRADO",
        estadoCobroEnvio: "REINTEGRADO",
        choferId: "c1",
        logisticaId: "l1",
        targetChoferId: "c1",
        targetLogisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("10. saldo positivo → pagar al chofer", () => {
    expect(resolveSaldoDireccion(22000)).toBe("PAGAR_CHOFER");
  });

  it("11. saldo negativo → devolver a logística", () => {
    const saldo = calcSaldo({
      totalEntregas: 10000,
      totalCobrosRetenidos: 15000,
      ajustes: 0,
    });
    expect(saldo).toBe(-5000);
    expect(resolveSaldoDireccion(saldo)).toBe("DEVOLVER_LOGISTICA");
  });

  it("12. saldo cero → compensada", () => {
    expect(
      resolveSaldoDireccion(
        calcSaldo({
          totalEntregas: 8000,
          totalCobrosRetenidos: 8000,
          ajustes: 0,
        }),
      ),
    ).toBe("COMPENSADA");
  });

  it("13. ajustes positivos y negativos", () => {
    const n = normalizeGastosExtras([
      { titulo: "Bonus", monto: 500 },
      { titulo: "Descuento", monto: -200 },
    ]);
    expect(Array.isArray(n) && n).toEqual([
      { titulo: "Bonus", monto: 500 },
      { titulo: "Descuento", monto: -200 },
    ]);
    const ajustes = Array.isArray(n) ? n.reduce((a, g) => a + g.monto, 0) : 0;
    expect(
      calcSaldo({
        totalEntregas: 10000,
        totalCobrosRetenidos: 0,
        ajustes,
      }),
    ).toBe(10300);
  });

  it("14. particular entra igual que entrega normal (misma fórmula)", () => {
    expect(
      calcSaldo({
        totalEntregas: 1500,
        totalCobrosRetenidos: 4000,
        ajustes: 0,
      }),
    ).toBe(-2500);
  });

  it("17. entregar sin cobrar: entrega suma, sin descuento cobro", () => {
    expect(
      calcSaldo({
        totalEntregas: 1500,
        totalCobrosRetenidos: 0,
        ajustes: 0,
      }),
    ).toBe(1500);
  });

  it("20. histórico sin cobros: saldo = total entregas", () => {
    expect(
      calcSaldo({
        totalEntregas: 45000,
        totalCobrosRetenidos: 0,
        ajustes: 0,
      }),
    ).toBe(45000);
  });
});
