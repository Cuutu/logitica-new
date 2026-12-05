import { describe, expect, it, vi } from "vitest";
import {
  guardarPasswordNueva,
  marcaPassword,
  sesionVigenteSegunPassword,
} from "@/lib/password-change";

const CAMBIO = new Date("2026-12-04T15:00:00.000Z");

describe("sesionVigenteSegunPassword", () => {
  it("vale si nunca se cambió la contraseña", () => {
    expect(sesionVigenteSegunPassword(null, null)).toBe(true);
  });

  it("vale para tokens viejos sin marca mientras no haya cambio", () => {
    expect(sesionVigenteSegunPassword(undefined, null)).toBe(true);
  });

  it("corta tokens viejos sin marca después de un cambio", () => {
    expect(sesionVigenteSegunPassword(undefined, CAMBIO)).toBe(false);
  });

  it("vale si el token se emitió con la contraseña actual", () => {
    expect(sesionVigenteSegunPassword(marcaPassword(CAMBIO), CAMBIO)).toBe(true);
  });

  it("corta si la contraseña cambió de nuevo", () => {
    const anterior = marcaPassword(new Date("2026-11-01T10:00:00.000Z"));
    expect(sesionVigenteSegunPassword(anterior, CAMBIO)).toBe(false);
  });
});

describe("guardarPasswordNueva", () => {
  it("guarda hash y fecha, y revoca las sesiones de la app", async () => {
    const tx = {
      user: { update: vi.fn().mockResolvedValue({}) },
      mobileSession: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };

    const now = await guardarPasswordNueva(tx as never, {
      userId: "u1",
      hash: "h",
      now: CAMBIO,
      data: { activo: true },
    });

    expect(now).toBe(CAMBIO);
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { activo: true, password: "h", passwordChangedAt: CAMBIO },
    });
    expect(tx.mobileSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", revokedAt: null },
      data: { revokedAt: CAMBIO },
    });
  });
});
