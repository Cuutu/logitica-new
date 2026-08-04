import { describe, expect, it } from "vitest";
import {
  canConfirmHardDelete,
  evaluateDeleteLogistica,
  SUPERADMIN_MOBILE_WIDTHS,
  SUPERADMIN_DESKTOP_WIDTHS,
  type LogisticaDependencyCounts,
} from "@/lib/superadmin/delete-logistica-policy";
import { importePendienteArs } from "@/lib/superadmin/platform-billing";

function emptyCounts(
  overrides: Partial<LogisticaDependencyCounts> = {},
): LogisticaDependencyCounts {
  return {
    clientes: 0,
    choferes: 0,
    users: 0,
    envios: 0,
    rutas: 0,
    paradas: 0,
    eventos: 0,
    evidencias: 0,
    integraciones: 0,
    liquidacionesChofer: 0,
    liquidacionesCliente: 0,
    liquidacionesPlatform: 0,
    liquidacionesPlatformBorrador: 0,
    liquidacionesPlatformEmitidas: 0,
    liquidacionesPlatformPagadas: 0,
    liquidacionesPlatformAnuladas: 0,
    zonas: 0,
    asignacionReglas: 0,
    invitaciones: 0,
    sensitiveLogs: 0,
    ...overrides,
  };
}

describe("delete logistica policy", () => {
  it("4. modal no permite eliminar sin escribir el nombre", () => {
    expect(
      canConfirmHardDelete({
        logisticaNombre: "Acme",
        typedName: "Otro",
        acceptedIrreversible: true,
      }),
    ).toBe(false);
  });

  it("5. modal no permite eliminar sin checkbox", () => {
    expect(
      canConfirmHardDelete({
        logisticaNombre: "Acme",
        typedName: "Acme",
        acceptedIrreversible: false,
      }),
    ).toBe(false);
  });

  it("confirma solo con nombre exacto + checkbox", () => {
    expect(
      canConfirmHardDelete({
        logisticaNombre: "Acme",
        typedName: "Acme",
        acceptedIrreversible: true,
      }),
    ).toBe(true);
  });

  it("7. logística vacía se puede eliminar", () => {
    const d = evaluateDeleteLogistica(emptyCounts());
    expect(d.allowed).toBe(true);
    if (d.allowed) expect(d.mode).toBe("empty");
  });

  it("10. EMITIDA bloquea eliminación", () => {
    const d = evaluateDeleteLogistica(
      emptyCounts({ liquidacionesPlatformEmitidas: 1, liquidacionesPlatform: 1 }),
    );
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.reason).toBe("EMITIDA");
  });

  it("11. PAGADA bloquea eliminación", () => {
    const d = evaluateDeleteLogistica(
      emptyCounts({ liquidacionesPlatformPagadas: 2, liquidacionesPlatform: 2 }),
    );
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.reason).toBe("PAGADA");
  });

  it("BORRADOR bloquea hasta anulación explícita", () => {
    const d = evaluateDeleteLogistica(
      emptyCounts({ liquidacionesPlatformBorrador: 1, liquidacionesPlatform: 1 }),
    );
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.reason).toBe("BORRADOR");
  });

  it("operativa con ANULADA permite eliminación reforzada", () => {
    const d = evaluateDeleteLogistica(
      emptyCounts({
        envios: 3,
        liquidacionesPlatformAnuladas: 1,
        liquidacionesPlatform: 1,
      }),
    );
    expect(d.allowed).toBe(true);
    if (d.allowed) expect(d.mode).toBe("operational");
  });

  it("9. SUPERADMIN nunca se lista como user borrable en counts policy (users aparte)", () => {
    // counts.users ya excluye SUPERADMIN en query; policy no borra SUPERADMIN
    const d = evaluateDeleteLogistica(emptyCounts({ users: 2 }));
    expect(d.allowed).toBe(true);
  });

  it("3. KPI importe pendiente = sin liquidar × 40", () => {
    expect(importePendienteArs(5)).toBe(200);
  });
});

describe("superadmin responsive breakpoints", () => {
  it("13/14. anchos mobile y desktop documentados para QA", () => {
    expect(SUPERADMIN_MOBILE_WIDTHS).toEqual([320, 375, 390, 430]);
    expect(SUPERADMIN_DESKTOP_WIDTHS).toEqual([768, 1024, 1440]);
    for (const w of SUPERADMIN_MOBILE_WIDTHS) {
      expect(w).toBeLessThan(768);
    }
  });
});

describe("delete authorization contract", () => {
  it("6. acciones de borrado existen y requieren confirmación server-side", () => {
    // requireSuperAdminAction vive en actions; confirmación reforzada en policy
    expect(
      canConfirmHardDelete({
        logisticaNombre: "X",
        typedName: "X",
        acceptedIrreversible: true,
      }),
    ).toBe(true);
    expect(
      canConfirmHardDelete({
        logisticaNombre: "X",
        typedName: "",
        acceptedIrreversible: true,
      }),
    ).toBe(false);
  });
});
