import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { isEligibleMobileDriver, hashMobileToken } from "@/lib/mobile-driver/auth";
import {
  decryptDni,
  encryptDni,
  normalizeAndValidateDni,
  prepareDeliveryEvidence,
} from "@/lib/mobile-driver/evidence-crypto";
import { MobileDriverError } from "@/lib/mobile-driver/errors";
import {
  assertNoSensitiveConflictFields,
  detectOfflineConflict,
  hasOnlyTerminalStops,
  routeStopStateFromLegacy,
} from "@/lib/mobile-driver/routes";
import { isMobileApiPath } from "@/lib/mobile-driver/path";

describe("mobile driver domain compatibility", () => {
  it("maps legacy shipment states without changing legacy values", () => {
    expect(routeStopStateFromLegacy("ASIGNADO")).toBe("ASIGNADA");
    expect(routeStopStateFromLegacy("EN_CAMINO")).toBe("EN_CAMINO");
    expect(routeStopStateFromLegacy("ENTREGADO")).toBe("ENTREGADA");
    expect(routeStopStateFromLegacy("FALLIDO")).toBe("FALLIDA");
    expect(routeStopStateFromLegacy("REPROGRAMADO")).toBe("CANCELADA");
    expect(routeStopStateFromLegacy("CANCELADO")).toBe("CANCELADA");
    expect(routeStopStateFromLegacy("PENDIENTE")).toBe("ASIGNADA");
  });

  it("only accepts delivered, failed or cancelled stops as terminal", () => {
    expect(hasOnlyTerminalStops(["ENTREGADA", "FALLIDA", "CANCELADA"])).toBe(true);
    expect(hasOnlyTerminalStops(["ENTREGADA", "EN_CAMINO"])).toBe(false);
    expect(hasOnlyTerminalStops(["ASIGNADA"])).toBe(false);
  });

  it("detects offline reassignment, cancellation and prior resolution", () => {
    expect(
      detectOfflineConflict({
        expectedRouteId: "r1",
        currentRouteId: "r2",
        currentState: "ASIGNADA",
        removedAt: null,
      }),
    ).toBe("STOP_REASSIGNED");
    expect(
      detectOfflineConflict({
        expectedRouteId: "r1",
        currentRouteId: "r1",
        currentState: "CANCELADA",
        removedAt: null,
      }),
    ).toBe("STOP_CANCELLED");
    expect(
      detectOfflineConflict({
        expectedRouteId: "r1",
        currentRouteId: "r1",
        currentState: "ENTREGADA",
        removedAt: null,
      }),
    ).toBe("STOP_ALREADY_RESOLVED");
  });

  it("rejects sensitive fields in conflict snapshots", () => {
    expect(() =>
      assertNoSensitiveConflictFields({ state: "CANCELADA", version: 2 }),
    ).not.toThrow();
    expect(() =>
      assertNoSensitiveConflictFields({ evidence: { dni: "12345678" } }),
    ).toThrow(MobileDriverError);
    expect(() =>
      assertNoSensitiveConflictFields({ photoStorageKey: "private/key" }),
    ).toThrow(MobileDriverError);
  });
});

describe("mobile driver permissions", () => {
  const eligible = {
    role: "CHOFER",
    userActive: true,
    driverActive: true,
    hasDriver: true,
    hasLogistica: true,
    logisticaActive: true,
  };

  it("requires an active driver user and tenant", () => {
    expect(isEligibleMobileDriver(eligible)).toBe(true);
    expect(isEligibleMobileDriver({ ...eligible, role: "ADMIN" })).toBe(true);
    expect(isEligibleMobileDriver({ ...eligible, userActive: false })).toBe(false);
    expect(isEligibleMobileDriver({ ...eligible, driverActive: false })).toBe(false);
    expect(isEligibleMobileDriver({ ...eligible, logisticaActive: false })).toBe(false);
  });

  it("recognizes only the versioned mobile API namespace", () => {
    expect(isMobileApiPath("/api/mobile/v1/driver-day")).toBe(true);
    expect(isMobileApiPath("/api/mobile/v1")).toBe(true);
    expect(isMobileApiPath("/api/mobile/v2/driver-day")).toBe(false);
    expect(isMobileApiPath("/api/chofer/ubicacion")).toBe(false);
  });

  it("hashes bearer tokens deterministically without retaining the token", () => {
    const token = "secret-session-token";
    const hash = hashMobileToken(token);
    expect(hash).toHaveLength(64);
    expect(hash).toBe(hashMobileToken(token));
    expect(hash).not.toContain(token);
  });
});

describe("delivery evidence encryption", () => {
  const context = {
    logisticaId: "logistica-1",
    evidenceId: "evidence-1",
    eventId: "event-1",
  };

  afterEach(() => {
    delete process.env.DELIVERY_EVIDENCE_ACTIVE_KEY_VERSION;
    delete process.env.DELIVERY_EVIDENCE_KEY_TEST;
  });

  it("validates a numeric full DNI", () => {
    expect(normalizeAndValidateDni("12345678")).toBe("12345678");
    expect(() => normalizeAndValidateDni("12.345.678")).toThrow(MobileDriverError);
    expect(() => normalizeAndValidateDni("ABC12345")).toThrow(MobileDriverError);
  });

  it("encrypts with authenticated context and keeps only last four for lookup", () => {
    process.env.DELIVERY_EVIDENCE_ACTIVE_KEY_VERSION = "TEST";
    process.env.DELIVERY_EVIDENCE_KEY_TEST = Buffer.alloc(32, 7).toString("base64");

    const encrypted = encryptDni("12345678", context);
    expect(encrypted.dniLast4).toBe("5678");
    expect(encrypted.dniCiphertext.toString("utf8")).not.toContain("12345678");
    expect(decryptDni(encrypted, context)).toBe("12345678");
    expect(() =>
      decryptDni(encrypted, { ...context, eventId: "different-event" }),
    ).toThrow();
  });

  it("prepares mandatory evidence fields and a 180-day expiry", () => {
    process.env.DELIVERY_EVIDENCE_ACTIVE_KEY_VERSION = "TEST";
    process.env.DELIVERY_EVIDENCE_KEY_TEST = Buffer.alloc(32, 7).toString("base64");
    const capturedAt = new Date("2026-07-22T15:00:00.000Z");

    const prepared = prepareDeliveryEvidence({
      ...context,
      routeStopId: "stop-1",
      recipientFullName: "  Ana   Pérez ",
      dni: "12345678",
      capturedAt,
      capturedLat: -34.6037,
      capturedLng: -58.3816,
      createdByUserId: "user-1",
      createdByDeviceId: "device-1",
    });

    expect(prepared.recipientFullName).toBe("Ana Pérez");
    expect(prepared.dniLast4).toBe("5678");
    expect(prepared).not.toHaveProperty("dni");
    expect(prepared.expiresAt.toISOString()).toBe("2027-01-18T15:00:00.000Z");
  });
});
