import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    passwordResetToken: {
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    user: { update: vi.fn() },
    mobileSession: { updateMany: vi.fn() },
  };
  return {
    tx,
    findUnique: vi.fn(),
    count: vi.fn(),
    transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    findUser: vi.fn(),
    sendEmail: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    passwordResetToken: {
      findUnique: mocks.findUnique,
      count: mocks.count,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/portal-login.server", () => ({
  findUserByLoginIdentifier: mocks.findUser,
}));
vi.mock("@/lib/email/send", () => ({ sendEmail: mocks.sendEmail }));

import {
  RESET_TTL_ADMIN_MS,
  consumeResetToken,
  createPasswordResetToken,
  generateResetToken,
  hashResetToken,
  isWellFormedResetToken,
  lookupResetToken,
  requestPasswordResetByEmail,
  resolveResetTokenEstado,
  validateNewPassword,
} from "@/lib/password-reset";

const NOW = new Date("2026-12-04T15:00:00.000Z");
const EN_UNA_HORA = new Date(NOW.getTime() + 60 * 60 * 1000);
const HACE_UN_MINUTO = new Date(NOW.getTime() - 60 * 1000);

function sha256(v: string) {
  return createHash("sha256").update(v).digest("hex");
}

function tokenRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "tok-1",
    usedAt: null,
    expiresAt: EN_UNA_HORA,
    userId: "user-1",
    creadoPorId: null,
    user: {
      id: "user-1",
      email: "chofer@ejemplo.com",
      nombre: "Juan",
      activo: true,
      logistica: { nombre: "Envíos Sur" },
      cliente: null,
    },
    ...overrides,
  };
}

describe("token de recuperación (puro)", () => {
  it("genera 32 bytes en base64url y guarda solo el SHA-256", () => {
    const { token, tokenHash } = generateResetToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(tokenHash).toBe(sha256(token));
    expect(tokenHash).not.toContain(token);
  });

  it("no repite tokens", () => {
    const seen = new Set(Array.from({ length: 50 }, () => generateResetToken().token));
    expect(seen.size).toBe(50);
  });

  it("el hash es determinístico", () => {
    expect(hashResetToken("abc")).toBe(sha256("abc"));
  });

  it("rechaza tokens mal formados antes de ir a la DB", () => {
    expect(isWellFormedResetToken(generateResetToken().token)).toBe(true);
    expect(isWellFormedResetToken("")).toBe(false);
    expect(isWellFormedResetToken("corto")).toBe(false);
    expect(isWellFormedResetToken("a".repeat(44))).toBe(false);
    expect(isWellFormedResetToken(`${"a".repeat(42)}=`)).toBe(false);
    expect(isWellFormedResetToken(null)).toBe(false);
  });

  it("valida la contraseña nueva", () => {
    expect(validateNewPassword("", "")).toMatch(/Ingresá/);
    expect(validateNewPassword("12345", "12345")).toMatch(/al menos 6/);
    expect(validateNewPassword("123456", "123457")).toMatch(/no coinciden/);
    expect(validateNewPassword("a".repeat(73), "a".repeat(73))).toMatch(
      /demasiado larga/,
    );
    expect(validateNewPassword("123456", "123456")).toBeNull();
  });

  it("resuelve el estado del token", () => {
    const base = { usedAt: null, expiresAt: EN_UNA_HORA, userActivo: true };
    expect(resolveResetTokenEstado(base, NOW)).toBe("valido");
    expect(resolveResetTokenEstado({ ...base, usedAt: NOW }, NOW)).toBe("usado");
    expect(
      resolveResetTokenEstado({ ...base, expiresAt: HACE_UN_MINUTO }, NOW),
    ).toBe("vencido");
    // Vence justo ahora → vencido (límite exclusivo)
    expect(resolveResetTokenEstado({ ...base, expiresAt: NOW }, NOW)).toBe(
      "vencido",
    );
    expect(resolveResetTokenEstado({ ...base, userActivo: false }, NOW)).toBe(
      "usuario_inactivo",
    );
    // Usado tiene prioridad sobre vencido
    expect(
      resolveResetTokenEstado(
        { usedAt: NOW, expiresAt: HACE_UN_MINUTO, userActivo: true },
        NOW,
      ),
    ).toBe("usado");
  });
});

describe("createPasswordResetToken", () => {
  beforeEach(() => vi.clearAllMocks());

  it("guarda el hash, no el token, y anula pendientes si se pide", async () => {
    const res = await createPasswordResetToken({
      userId: "user-1",
      creadoPorId: "admin-1",
      ttlMs: RESET_TTL_ADMIN_MS,
      anularPendientes: true,
      now: NOW,
    });

    expect(res.url).toMatch(new RegExp(`/recuperar/${res.token}$`));
    expect(res.expiresAt.getTime() - NOW.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(mocks.tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", usedAt: null },
      data: { usedAt: NOW },
    });
    const data = mocks.tx.passwordResetToken.create.mock.calls[0]![0].data;
    expect(data.tokenHash).toBe(sha256(res.token));
    expect(JSON.stringify(data)).not.toContain(res.token);
    expect(data.creadoPorId).toBe("admin-1");
  });
});

describe("requestPasswordResetByEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.count.mockResolvedValue(0);
    mocks.sendEmail.mockResolvedValue({ sent: true, provider: "dev" });
  });

  it("no hace nada si el email no existe", async () => {
    mocks.findUser.mockResolvedValue(null);
    await expect(requestPasswordResetByEmail("nadie@ejemplo.com", NOW)).resolves.toBe(
      "omitido",
    );
    expect(mocks.tx.passwordResetToken.create).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("no manda a usuarios inactivos ni a emails sintéticos del portal", async () => {
    mocks.findUser.mockResolvedValue({ ...tokenRow().user, activo: false });
    await expect(requestPasswordResetByEmail("chofer@ejemplo.com", NOW)).resolves.toBe(
      "omitido",
    );
    await expect(
      requestPasswordResetByEmail("cl123@portal.tukit.app", NOW),
    ).resolves.toBe("omitido");
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("respeta el tope de pedidos por hora", async () => {
    mocks.findUser.mockResolvedValue(tokenRow().user);
    mocks.count.mockResolvedValue(3);
    await expect(requestPasswordResetByEmail("chofer@ejemplo.com", NOW)).resolves.toBe(
      "omitido",
    );
    expect(mocks.tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it("crea token de 1 hora y manda el link por email", async () => {
    mocks.findUser.mockResolvedValue(tokenRow().user);
    await expect(
      requestPasswordResetByEmail("  Chofer@Ejemplo.com ", NOW),
    ).resolves.toBe("enviado");

    expect(mocks.findUser).toHaveBeenCalledWith("chofer@ejemplo.com");
    const data = mocks.tx.passwordResetToken.create.mock.calls[0]![0].data;
    expect(data.expiresAt).toEqual(EN_UNA_HORA);
    expect(data.creadoPorId).toBeNull();
    // Pedidos por email no anulan links anteriores
    expect(mocks.tx.passwordResetToken.updateMany).not.toHaveBeenCalled();

    const mail = mocks.sendEmail.mock.calls[0]![0];
    expect(mail.to).toBe("chofer@ejemplo.com");
    const token = /\/recuperar\/([A-Za-z0-9_-]{43})/.exec(mail.text)?.[1];
    expect(token).toBeTruthy();
    expect(sha256(token!)).toBe(data.tokenHash);
    expect(mail.html).toContain(`/recuperar/${token}`);
  });
});

describe("lookupResetToken", () => {
  beforeEach(() => vi.clearAllMocks());

  it("token mal formado o inexistente → inválido", async () => {
    await expect(lookupResetToken("x", NOW)).resolves.toEqual({ estado: "invalido" });
    expect(mocks.findUnique).not.toHaveBeenCalled();

    mocks.findUnique.mockResolvedValue(null);
    await expect(
      lookupResetToken(generateResetToken().token, NOW),
    ).resolves.toEqual({ estado: "invalido" });
  });

  it("busca por hash y devuelve datos para el formulario", async () => {
    const { token, tokenHash } = generateResetToken();
    mocks.findUnique.mockResolvedValue(tokenRow());
    const res = await lookupResetToken(token, NOW);
    expect(mocks.findUnique.mock.calls[0]![0].where).toEqual({ tokenHash });
    expect(res).toMatchObject({
      estado: "valido",
      nombre: "Juan",
      loginLabel: "chofer@ejemplo.com",
      creadoPorAdmin: false,
      logisticaNombre: "Envíos Sur",
    });
  });

  it("vencido generado por admin", async () => {
    mocks.findUnique.mockResolvedValue(
      tokenRow({ expiresAt: HACE_UN_MINUTO, creadoPorId: "admin-1" }),
    );
    await expect(
      lookupResetToken(generateResetToken().token, NOW),
    ).resolves.toEqual({
      estado: "vencido",
      creadoPorAdmin: true,
      logisticaNombre: "Envíos Sur",
    });
  });
});

describe("consumeResetToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tx.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
  });

  it("valida la contraseña antes de tocar la DB", async () => {
    const res = await consumeResetToken({
      token: generateResetToken().token,
      password: "123456",
      confirmacion: "otra",
      now: NOW,
    });
    expect(res).toEqual({ error: "Las contraseñas no coinciden" });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("cambia la contraseña, marca el token usado e invalida los demás", async () => {
    mocks.findUnique.mockResolvedValue(tokenRow());
    const res = await consumeResetToken({
      token: generateResetToken().token,
      password: "nueva-clave",
      confirmacion: "nueva-clave",
      now: NOW,
    });

    expect(res).toEqual({
      success: true,
      userId: "user-1",
      loginId: "chofer@ejemplo.com",
      loginLabel: "chofer@ejemplo.com",
      creadoPorId: null,
    });

    const [claim, invalidar] = mocks.tx.passwordResetToken.updateMany.mock.calls;
    expect(claim![0]).toEqual({
      where: { id: "tok-1", usedAt: null, expiresAt: { gt: NOW } },
      data: { usedAt: NOW },
    });
    expect(invalidar![0]).toEqual({
      where: { userId: "user-1", usedAt: null },
      data: { usedAt: NOW },
    });

    const update = mocks.tx.user.update.mock.calls[0]![0];
    expect(update.where).toEqual({ id: "user-1" });
    expect(update.data.password).not.toBe("nueva-clave");
    await expect(bcrypt.compare("nueva-clave", update.data.password)).resolves.toBe(
      true,
    );
    expect(update.data.passwordChangedAt).toEqual(NOW);
    expect(mocks.tx.mobileSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      data: { revokedAt: NOW },
    });
  });

  it("si otro pedido ganó el token, no cambia la contraseña", async () => {
    mocks.findUnique.mockResolvedValue(tokenRow());
    mocks.tx.passwordResetToken.updateMany.mockResolvedValueOnce({ count: 0 });
    const res = await consumeResetToken({
      token: generateResetToken().token,
      password: "nueva-clave",
      confirmacion: "nueva-clave",
      now: NOW,
    });
    expect(res).toMatchObject({ estado: "usado" });
    expect(mocks.tx.user.update).not.toHaveBeenCalled();
  });

  it.each([
    [{ usedAt: HACE_UN_MINUTO }, "usado"],
    [{ expiresAt: HACE_UN_MINUTO }, "vencido"],
  ])("rechaza tokens no válidos (%o)", async (overrides, estado) => {
    mocks.findUnique.mockResolvedValue(tokenRow(overrides));
    const res = await consumeResetToken({
      token: generateResetToken().token,
      password: "nueva-clave",
      confirmacion: "nueva-clave",
      now: NOW,
    });
    expect(res).toMatchObject({ estado });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rechaza si el usuario está inactivo", async () => {
    mocks.findUnique.mockResolvedValue(
      tokenRow({ user: { ...tokenRow().user, activo: false } }),
    );
    const res = await consumeResetToken({
      token: generateResetToken().token,
      password: "nueva-clave",
      confirmacion: "nueva-clave",
      now: NOW,
    });
    expect(res).toMatchObject({ estado: "usuario_inactivo" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
