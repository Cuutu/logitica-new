import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    choferInvitacion: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
  };
  return {
    tx,
    updateMany: vi.fn(),
    transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    choferInvitacion: { updateMany: mocks.updateMany },
    $transaction: mocks.transaction,
  },
}));

import {
  buildInvitacionUrl,
  resolveInvitacionEstado,
} from "@/lib/portal-invitacion";
import {
  anularChoferInvitacion,
  createChoferInvitacionLink,
  telefonoInvitacionKey,
} from "@/lib/chofer-invitacion";
import { publicAppUrl } from "@/lib/auth-routes";

const NOW = new Date("2026-12-04T15:00:00.000Z");
const MANANA = new Date("2026-12-05T15:00:00.000Z");
const AYER = new Date("2026-12-03T15:00:00.000Z");

describe("resolveInvitacionEstado", () => {
  const valida = {
    usadoAt: null,
    expiresAt: MANANA,
    revocadaAt: null,
    logisticaActiva: true,
  };

  it("válida", () => {
    expect(resolveInvitacionEstado(valida, NOW)).toBe("valida");
  });

  it("usada (o la tienda ya tiene acceso)", () => {
    expect(resolveInvitacionEstado({ ...valida, usadoAt: AYER }, NOW)).toBe("usada");
    expect(
      resolveInvitacionEstado({ ...valida, yaTieneAcceso: true }, NOW),
    ).toBe("usada");
  });

  it("vencida", () => {
    expect(resolveInvitacionEstado({ ...valida, expiresAt: AYER }, NOW)).toBe(
      "vencida",
    );
    expect(resolveInvitacionEstado({ ...valida, expiresAt: NOW }, NOW)).toBe(
      "vencida",
    );
  });

  it("anulada por una más nueva, aunque además esté vencida", () => {
    expect(resolveInvitacionEstado({ ...valida, revocadaAt: AYER }, NOW)).toBe(
      "anulada",
    );
    expect(
      resolveInvitacionEstado(
        { ...valida, revocadaAt: AYER, expiresAt: AYER },
        NOW,
      ),
    ).toBe("anulada");
  });

  it("logística desactivada → no disponible", () => {
    expect(
      resolveInvitacionEstado({ ...valida, logisticaActiva: false }, NOW),
    ).toBe("no_disponible");
  });

  it("usada tiene prioridad sobre todo", () => {
    expect(
      resolveInvitacionEstado(
        {
          usadoAt: AYER,
          expiresAt: AYER,
          revocadaAt: AYER,
          logisticaActiva: false,
        },
        NOW,
      ),
    ).toBe("usada");
  });
});

describe("telefonoInvitacionKey", () => {
  it("iguala formatos distintos del mismo celular AR", () => {
    const k = telefonoInvitacionKey("11 6758-0091");
    expect(k).toBe("5491167580091");
    expect(telefonoInvitacionKey("+54 9 11 6758 0091")).toBe(k);
    expect(telefonoInvitacionKey("011 15 6758-0091")).toBe(k);
  });

  it("sin dígitos no hay clave", () => {
    expect(telefonoInvitacionKey("")).toBeNull();
    expect(telefonoInvitacionKey("  ")).toBeNull();
    expect(telefonoInvitacionKey(null)).toBeNull();
  });
});

describe("URL pública de invitaciones", () => {
  const env = process.env as Record<string, string | undefined>;
  const prev = { AUTH_URL: env.AUTH_URL, NODE_ENV: env.NODE_ENV };

  afterEach(() => {
    env.AUTH_URL = prev.AUTH_URL;
    env.NODE_ENV = prev.NODE_ENV;
  });

  it("usa AUTH_URL (appUrl) si está configurado", () => {
    env.AUTH_URL = "https://staging.tukit.app/";
    expect(publicAppUrl()).toBe("https://staging.tukit.app");
    expect(buildInvitacionUrl("abc")).toBe("https://staging.tukit.app/invitar/abc");
  });

  it("sin AUTH_URL en producción cae al dominio público, no a localhost", () => {
    delete env.AUTH_URL;
    env.NODE_ENV = "production";
    expect(publicAppUrl()).toBe("https://tukit.app");
  });

  it("sin AUTH_URL en desarrollo usa localhost", () => {
    delete env.AUTH_URL;
    env.NODE_ENV = "development";
    expect(publicAppUrl()).toBe("http://localhost:3000");
  });
});

describe("createChoferInvitacionLink", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tx.choferInvitacion.updateMany.mockResolvedValue({ count: 1 });
  });

  it("anula las pendientes del mismo teléfono (en otro formato) y no las de otros", async () => {
    mocks.tx.choferInvitacion.findMany.mockResolvedValue([
      { id: "inv-mismo", telefono: "+54 9 11 6758-0091" },
      { id: "inv-otro", telefono: "11 4444-5555" },
      { id: "inv-sin-tel", telefono: "" },
    ]);

    const res = await createChoferInvitacionLink({
      logisticaId: "log-1",
      creadoPorId: "admin-1",
      nombre: " Juan ",
      telefono: "011 15 6758 0091",
    });

    expect(res).toMatchObject({ success: true, anuladas: 1 });
    const where = mocks.tx.choferInvitacion.findMany.mock.calls[0]![0].where;
    expect(where).toMatchObject({
      logisticaId: "log-1",
      usadoAt: null,
      revocadaAt: null,
    });
    expect(mocks.tx.choferInvitacion.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["inv-mismo"] }, usadoAt: null, revocadaAt: null },
      data: { revocadaAt: expect.any(Date) },
    });
    const created = mocks.tx.choferInvitacion.create.mock.calls[0]![0].data;
    expect(created).toMatchObject({
      logisticaId: "log-1",
      nombre: "Juan",
      telefono: "011 15 6758 0091",
    });
    expect("url" in res && res.url).toContain(`/invitar/${created.token}`);
  });

  it("sin teléfono no anula nada", async () => {
    const res = await createChoferInvitacionLink({
      logisticaId: "log-1",
      creadoPorId: "admin-1",
      nombre: "Ana",
    });
    expect(res).toMatchObject({ success: true, anuladas: 0 });
    expect(mocks.tx.choferInvitacion.findMany).not.toHaveBeenCalled();
    expect(mocks.tx.choferInvitacion.updateMany).not.toHaveBeenCalled();
  });

  it("exige nombre", async () => {
    await expect(
      createChoferInvitacionLink({
        logisticaId: "log-1",
        creadoPorId: "admin-1",
        nombre: "  ",
      }),
    ).resolves.toEqual({ error: "Nombre es obligatorio" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

describe("anularChoferInvitacion", () => {
  beforeEach(() => vi.clearAllMocks());

  it("solo anula pendientes de la misma logística", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      anularChoferInvitacion({ logisticaId: "log-1", invitacionId: "inv-1", now: NOW }),
    ).resolves.toEqual({ success: true });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: "inv-1",
        logisticaId: "log-1",
        usadoAt: null,
        revocadaAt: null,
      },
      data: { revocadaAt: NOW },
    });
  });

  it("si ya no está pendiente devuelve error", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      anularChoferInvitacion({ logisticaId: "log-1", invitacionId: "inv-1" }),
    ).resolves.toEqual({ error: "La invitación ya no está pendiente" });
  });
});
