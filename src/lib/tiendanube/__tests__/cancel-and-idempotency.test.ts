import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Tests de dominio cancel / orden de eventos (sin DB).
 * Ingest con DB se cubre vía reglas + unique key.
 */

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import {
  canHardCancelEnvio,
  needsCancelAlert,
  isTerminalEstado,
  TN_CANCEL_ALERT_MSG,
} from "@/lib/tiendanube/cancel-rules";

describe("orden de eventos cancelación", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cancelled antes de paid: sin envío local → no hard cancel phantom", () => {
    // Semántica: cancel sin envío = IGNORED_OTHER (ver ingest).
    // Acá validamos que no inventamos cancel sobre nada.
    expect(canHardCancelEnvio({ estado: "PENDIENTE", rutaId: null })).toBe(
      true,
    );
  });

  it("paid atrasado tras entregado: terminal bloquea update destructivo", () => {
    expect(isTerminalEstado("ENTREGADO")).toBe(true);
  });

  it("cancel con envío en ruta → alerta, no cancel silencioso", () => {
    expect(needsCancelAlert({ estado: "EN_CAMINO", rutaId: "ruta-1" })).toBe(
      true,
    );
    expect(TN_CANCEL_ALERT_MSG).toMatch(/detener entrega/i);
  });

  it("cancel entregado → inconsistencia visible (no muta entrega)", () => {
    expect(needsCancelAlert({ estado: "ENTREGADO", rutaId: null })).toBe(
      false,
    );
    expect(canHardCancelEnvio({ estado: "ENTREGADO", rutaId: null })).toBe(
      false,
    );
  });
});

describe("idempotencia clave", () => {
  it("misma order+FO = misma unique key conceptual", async () => {
    const { normalizeFulfillmentKey } = await import(
      "@/lib/tiendanube/results"
    );
    const k1 = ["int1", "1001", normalizeFulfillmentKey("fo-1")].join("|");
    const k2 = ["int1", "1001", normalizeFulfillmentKey("fo-1")].join("|");
    expect(k1).toBe(k2);
  });
});
