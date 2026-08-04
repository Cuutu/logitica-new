import { describe, expect, it } from "vitest";
import {
  canManageLogistica,
  canOperateAsDriver,
  choferBadgeFromUserRol,
} from "@/lib/capabilities";
import { parseAppMode } from "@/lib/app-mode-shared";
import { validateChoferProfileFields } from "@/lib/chofer-profile-fields";
import { formatChoferOptionLabel } from "@/lib/chofer-label";
import { homeForRol } from "@/lib/auth-routes";

/** Copia de la regla mobile (evita importar auth con server-only). */
function isEligibleMobileDriver(input: {
  role: string;
  userActive: boolean;
  driverActive: boolean | null;
  hasDriver: boolean;
  hasLogistica: boolean;
  logisticaActive: boolean | null;
}) {
  const roleOk =
    input.role === "CHOFER" ||
    input.role === "ADMIN" ||
    input.role === "SUPERVISOR";
  return (
    roleOk &&
    input.userActive &&
    input.hasDriver &&
    input.driverActive === true &&
    input.hasLogistica &&
    input.logisticaActive !== false
  );
}

describe("capabilities — modo gestión / chofer", () => {
  it("canManageLogistica solo ADMIN/SUPERVISOR con logística", () => {
    expect(
      canManageLogistica({ rol: "ADMIN", logisticaId: "l1" }),
    ).toBe(true);
    expect(
      canManageLogistica({ rol: "SUPERVISOR", logisticaId: "l1" }),
    ).toBe(true);
    expect(canManageLogistica({ rol: "CHOFER", logisticaId: "l1" })).toBe(
      false,
    );
    expect(canManageLogistica({ rol: "ADMIN", logisticaId: null })).toBe(
      false,
    );
  });

  it("canOperateAsDriver: CHOFER o admin con perfil vinculado", () => {
    expect(
      canOperateAsDriver({
        rol: "CHOFER",
        choferId: "c1",
        logisticaId: "l1",
      }),
    ).toBe(true);
    expect(
      canOperateAsDriver({
        rol: "ADMIN",
        choferId: "c1",
        logisticaId: "l1",
      }),
    ).toBe(true);
    expect(
      canOperateAsDriver({
        rol: "ADMIN",
        choferId: null,
        logisticaId: "l1",
      }),
    ).toBe(false);
    expect(
      canOperateAsDriver({
        rol: "CLIENTE",
        choferId: "c1",
        logisticaId: "l1",
      }),
    ).toBe(false);
  });

  it("cookie de modo sola no otorga canOperateAsDriver", () => {
    // Sin choferId, aunque el rol sea ADMIN
    expect(
      canOperateAsDriver({
        rol: "ADMIN",
        choferId: undefined,
        logisticaId: "l1",
      }),
    ).toBe(false);
  });
});

describe("validación perfil chofer (misma que invitación)", () => {
  it("exige nombre; teléfono opcional", () => {
    expect(validateChoferProfileFields({ nombre: "  " })).toEqual({
      error: "Nombre es obligatorio",
    });
    expect(
      validateChoferProfileFields({ nombre: " Ana ", telefono: " 11 " }),
    ).toEqual({ nombre: "Ana", telefono: "11" });
    expect(validateChoferProfileFields({ nombre: "Ana" })).toEqual({
      nombre: "Ana",
      telefono: "",
    });
  });
});

describe("app mode cookie", () => {
  it("parsea solo GESTION | CHOFER", () => {
    expect(parseAppMode("GESTION")).toBe("GESTION");
    expect(parseAppMode("CHOFER")).toBe("CHOFER");
    expect(parseAppMode("admin")).toBeNull();
    expect(parseAppMode(null)).toBeNull();
  });
});

describe("homeForRol respeta modo chofer de admin", () => {
  it("ADMIN en modo CHOFER va a /chofer", () => {
    expect(
      homeForRol("ADMIN", "l1", true, { appMode: "CHOFER", choferId: "c1" }),
    ).toBe("/chofer");
    expect(homeForRol("ADMIN", "l1", true, { appMode: "GESTION" })).toBe(
      "/admin/inicio",
    );
    expect(homeForRol("CHOFER", "l1", true)).toBe("/chofer");
  });
});

describe("badge administrador en selectores", () => {
  it("marca ADMIN/SUPERVISOR", () => {
    expect(choferBadgeFromUserRol("ADMIN")).toBe("Administrador");
    expect(choferBadgeFromUserRol("CHOFER")).toBeNull();
    expect(formatChoferOptionLabel("Franco", "ADMIN")).toBe(
      "Franco · Administrador",
    );
    expect(formatChoferOptionLabel("Pedro", "CHOFER")).toBe("Pedro");
  });
});

describe("mobile: admin con perfil chofer elegible", () => {
  const base = {
    userActive: true,
    driverActive: true,
    hasDriver: true,
    hasLogistica: true,
    logisticaActive: true,
  };

  it("acepta CHOFER y ADMIN/SUPERVISOR con perfil", () => {
    expect(isEligibleMobileDriver({ ...base, role: "CHOFER" })).toBe(true);
    expect(isEligibleMobileDriver({ ...base, role: "ADMIN" })).toBe(true);
    expect(isEligibleMobileDriver({ ...base, role: "SUPERVISOR" })).toBe(true);
  });

  it("rechaza ADMIN sin perfil de chofer", () => {
    expect(
      isEligibleMobileDriver({ ...base, role: "ADMIN", hasDriver: false }),
    ).toBe(false);
  });
});
