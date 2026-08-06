import { describe, expect, it } from "vitest";
import {
  choferWhereLogistica,
  clienteWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant-where";
import {
  hasValidTenantSession,
  homeForRol,
} from "@/lib/auth-routes";
import { isLogisticaOperativa } from "@/lib/logistica-access";
import { isValidBrandColor } from "@/lib/logistica-branding";

describe("tenant where helpers", () => {
  const l1 = "logistica-aaa";
  const l2 = "logistica-bbb";

  it("envioWhereLogistica filtra por cliente.logisticaId", () => {
    expect(envioWhereLogistica(l1)).toEqual({
      cliente: { logisticaId: l1 },
    });
    expect(envioWhereLogistica(l2)).not.toEqual(envioWhereLogistica(l1));
  });

  it("clienteWhereLogistica filtra por logisticaId directo", () => {
    expect(clienteWhereLogistica(l1)).toEqual({ logisticaId: l1 });
  });

  it("choferWhereLogistica filtra por logisticaId directo", () => {
    expect(choferWhereLogistica(l1)).toEqual({ logisticaId: l1 });
  });

  it("rutaWhereLogistica filtra por chofer.logisticaId", () => {
    expect(rutaWhereLogistica(l1)).toEqual({
      chofer: { logisticaId: l1 },
    });
  });

  it("helpers de distintas logísticas no comparten claves de scope", () => {
    const envioL1 = envioWhereLogistica(l1);
    const envioL2 = envioWhereLogistica(l2);
    expect(envioL1.cliente?.logisticaId).toBe(l1);
    expect(envioL2.cliente?.logisticaId).toBe(l2);
    expect(envioL1).not.toEqual(envioL2);
  });

  it("merge de filtros admin conserva scope de logística", () => {
    const estado = "PENDIENTE" as const;
    const where = {
      estado,
      ...envioWhereLogistica(l1),
    };
    expect(where).toEqual({
      estado,
      cliente: { logisticaId: l1 },
    });
  });
});

describe("auth-routes tenant session", () => {
  it("SUPERADMIN siempre válido", () => {
    expect(hasValidTenantSession("SUPERADMIN")).toBe(true);
  });

  it("ADMIN requiere logisticaId y logística activa", () => {
    expect(hasValidTenantSession("ADMIN", "L1", true)).toBe(true);
    expect(hasValidTenantSession("ADMIN", "L1", false)).toBe(false);
    expect(hasValidTenantSession("ADMIN", null, true)).toBe(false);
  });

  it("usuario inactivo invalida sesión", () => {
    expect(hasValidTenantSession("ADMIN", "L1", true, false)).toBe(false);
  });

  it("homeForRol manda admin inactivo al login", () => {
    expect(homeForRol("ADMIN", "L1", false)).toBe("/login?relogin=1");
    // Home admin activo = /admin/inicio (no /admin)
    expect(homeForRol("ADMIN", "L1", true)).toBe("/admin/inicio");
    expect(homeForRol("SUPERADMIN")).toBe("/superadmin");
  });
});

describe("logistica operativa", () => {
  it("solo false bloquea", () => {
    expect(isLogisticaOperativa(true)).toBe(true);
    expect(isLogisticaOperativa(undefined)).toBe(true);
    expect(isLogisticaOperativa(false)).toBe(false);
  });
});

describe("branding color", () => {
  it("acepta hex valido", () => {
    expect(isValidBrandColor("#2563eb")).toBe(true);
    expect(isValidBrandColor("2563eb")).toBe(false);
  });
});

describe("aislamiento conceptual entre logísticas", () => {
  it("query L1 no matchea registro L2 con mismo estado", () => {
    const l1 = "logistica-1";
    const l2 = "logistica-2";

    const registroL2 = {
      id: "envio-1",
      estado: "PENDIENTE" as const,
      cliente: { logisticaId: l2 },
    };

    const scopeL1 = envioWhereLogistica(l1);
    const matchL1 =
      registroL2.cliente.logisticaId === scopeL1.cliente?.logisticaId;

    expect(matchL1).toBe(false);
  });
});
