/**
 * Tests unitarios de helpers ML (compare, map, keys).
 *
 * REGLA — no reimplementar el pipeline acá:
 * Un test no replica la lógica que verifica. Si necesitás simular una cadena
 * de eventos, entrá por syncMercadolibreEnvioFromShipment (processor real) y
 * afirmá sobre lo persistido en postgres-state-sync.test.ts.
 * Si es caro, es integración — no es excusa para simulateX en unitarios.
 */
import { describe, expect, it } from "vitest";
import {
  buildMlEffectKey,
  buildMlEventSortKey,
  canTransitionMercadolibreEstado,
  compareMlEventSortKeys,
  detectMlStatusOrderDiscrepancy,
  isLegitimateFlexStatusRegression,
  mapMercadolibreShipmentToEstado,
  ML_TERMINAL_ESTADOS,
  shipmentIdFromResource,
} from "@/lib/mercadolibre/state-sync";
import type { MercadolibreNotification } from "@/lib/mercadolibre/client";

describe("mercadolibre state-sync helpers", () => {
  const baseNotification: MercadolibreNotification = {
    resource: "/shipments/999",
    user_id: 1,
    topic: "shipments",
    sent: "2026-08-28T12:00:00.000Z",
    attempts: 2,
  };

  it("compare: stored más nuevo que incoming → positivo (evento viejo)", () => {
    const stored = buildMlEventSortKey(baseNotification);
    const stale = buildMlEventSortKey({
      ...baseNotification,
      sent: "2026-08-28T11:00:00.000Z",
      attempts: 0,
    });
    expect(compareMlEventSortKeys(stored, stale)).toBeGreaterThan(0);
    expect(canTransitionMercadolibreEstado("EN_CAMINO", "FALLIDO", 1)).toBe(
      false,
    );
  });

  it("compare: sin stored → incoming aplica", () => {
    const incoming = buildMlEventSortKey(baseNotification);
    expect(compareMlEventSortKeys(null, incoming)).toBeLessThan(0);
    expect(
      canTransitionMercadolibreEstado("ASIGNADO", "EN_CAMINO", -1),
    ).toBe(true);
  });

  it("mapea shipment ML a estados Tukit", () => {
    expect(
      mapMercadolibreShipmentToEstado({
        id: 1,
        status: "shipped",
        logistic_type: "self_service",
      }),
    ).toBe("EN_CAMINO");
    expect(
      mapMercadolibreShipmentToEstado({
        id: 1,
        status: "delivered",
        logistic_type: "self_service",
      }),
    ).toBe("ENTREGADO");
    expect(
      mapMercadolibreShipmentToEstado({
        id: 1,
        status: "ready_to_ship",
        logistic_type: "self_service",
      }),
    ).toBeNull();
  });

  it("solo ENTREGADO es terminal protegido", () => {
    expect(ML_TERMINAL_ESTADOS).toEqual(["ENTREGADO"]);
    expect(
      canTransitionMercadolibreEstado("ENTREGADO", "EN_CAMINO", -1),
    ).toBe(false);
  });

  it("reintento Flex FALLIDO→shipped no es discrepancia de orden", () => {
    expect(
      isLegitimateFlexStatusRegression({
        currentEstado: "FALLIDO",
        incomingStatus: "shipped",
      }),
    ).toBe(true);
    expect(
      detectMlStatusOrderDiscrepancy({
        currentEstado: "FALLIDO",
        incomingStatus: "shipped",
        incomingVsStored: -1,
      }),
    ).toBeNull();
  });

  it("ENTREGADO→shipped nuevo sí es discrepancia", () => {
    expect(
      detectMlStatusOrderDiscrepancy({
        currentEstado: "ENTREGADO",
        incomingStatus: "shipped",
        incomingVsStored: -1,
      }),
    ).toContain("shipped");
  });

  it("extrae shipment id del resource", () => {
    expect(shipmentIdFromResource("/shipments/43319685225")).toBe(
      "43319685225",
    );
  });

  it("effect key estable para idempotencia por efecto", () => {
    const key = buildMlEffectKey({
      integracionId: "int",
      envioId: "env",
      topic: "shipments",
      resource: "/shipments/1",
      sent: "2026-08-28T12:00:00.000Z",
      targetEstado: "ENTREGADO",
    });
    expect(key).toContain("ENTREGADO");
  });
});
