import { beforeEach, describe, expect, it, vi } from "vitest";

const { userFindUnique, userFindMany } = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: userFindUnique,
      findMany: userFindMany,
    },
  },
}));

import { findUserByLoginIdentifier } from "@/lib/portal-login.server";

describe("findUserByLoginIdentifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mantiene el login por email", async () => {
    const user = { id: "user-1", rol: "CHOFER", nombre: "Chofer" };
    userFindUnique.mockResolvedValue(user);

    await expect(
      findUserByLoginIdentifier("  CHOFER@TUKIT.APP  "),
    ).resolves.toBe(user);

    expect(userFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "chofer@tukit.app" } }),
    );
    expect(userFindMany).not.toHaveBeenCalled();
  });

  it("prioriza el nombre de portal para no cambiar el login legacy", async () => {
    const portalUser = { id: "portal-1", rol: "CLIENTE", nombre: "Mi tienda" };
    userFindMany.mockResolvedValueOnce([portalUser]);

    await expect(findUserByLoginIdentifier("Mi tienda")).resolves.toBe(
      portalUser,
    );

    expect(userFindMany).toHaveBeenCalledTimes(1);
  });

  it("acepta usuario en minúsculas aunque esté guardado con mayúsculas", async () => {
    const user = { id: "admin-1", rol: "ADMIN", nombre: "Demo01" };
    userFindMany.mockResolvedValueOnce([]).mockResolvedValueOnce([user]);

    await expect(findUserByLoginIdentifier("demo01")).resolves.toBe(user);
  });

  it("permite nombre único para choferes y operadores", async () => {
    const driver = { id: "driver-1", rol: "CHOFER", nombre: "José" };
    userFindMany.mockResolvedValueOnce([]).mockResolvedValueOnce([driver]);

    await expect(findUserByLoginIdentifier("José")).resolves.toBe(driver);

    expect(userFindMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          rol: { in: ["SUPERADMIN", "ADMIN", "SUPERVISOR", "CHOFER"] },
        }),
      }),
    );
  });

  it("rechaza nombres ambiguos", async () => {
    userFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: "driver-1", rol: "CHOFER", nombre: "José" },
        { id: "driver-2", rol: "CHOFER", nombre: "José" },
      ]);

    await expect(findUserByLoginIdentifier("José")).resolves.toBeNull();
  });
});
