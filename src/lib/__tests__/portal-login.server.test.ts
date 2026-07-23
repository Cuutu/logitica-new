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
    const user = { id: "user-1", rol: "CHOFER" };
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
    const portalUser = { id: "portal-1", rol: "CLIENTE" };
    userFindMany.mockResolvedValueOnce([portalUser]);

    await expect(findUserByLoginIdentifier("Mi tienda")).resolves.toBe(
      portalUser,
    );

    expect(userFindMany).toHaveBeenCalledTimes(1);
  });

  it("permite nombre único para choferes y operadores", async () => {
    const driver = { id: "driver-1", rol: "CHOFER" };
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
        { id: "driver-1", rol: "CHOFER" },
        { id: "driver-2", rol: "CHOFER" },
      ]);

    await expect(findUserByLoginIdentifier("José")).resolves.toBeNull();
  });
});
