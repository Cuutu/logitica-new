import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rutaFindMany: vi.fn(),
  envioUpdateMany: vi.fn(),
  email: vi.fn(),
  whatsapp: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ruta: { findMany: mocks.rutaFindMany },
    envio: { updateMany: mocks.envioUpdateMany },
  },
}));
vi.mock("@/lib/email/notify-envio", () => ({
  notifyEnvioProximoEmail: mocks.email,
}));
vi.mock("@/lib/whatsapp/notify", () => ({
  notifyEnvioProximo: mocks.whatsapp,
}));

import { avisarParadasProximas } from "@/lib/notifications/paradas-proximas";

function ruta(envios: Array<{ id: string; orden: number; avisoProximoAt?: Date | null }>) {
  return {
    id: "ruta-1",
    createdAt: new Date("2026-12-04T09:00:00-03:00"),
    envios: envios.map((e) => ({
      id: e.id,
      estado: "EN_CAMINO",
      orden: e.orden,
      postergadoAt: null,
      avisoProximoAt: e.avisoProximoAt ?? null,
    })),
  };
}

describe("avisarParadasProximas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.email.mockResolvedValue({ sent: true, provider: "dev" });
    mocks.whatsapp.mockResolvedValue({ skipped: true });
  });

  it("busca solo rutas EN_CURSO de hoy del chofer", async () => {
    mocks.rutaFindMany.mockResolvedValue([]);
    const now = new Date("2026-12-04T15:00:00-03:00");
    const res = await avisarParadasProximas("chofer-1", { now });
    expect(res.avisados).toEqual([]);
    const where = mocks.rutaFindMany.mock.calls[0]![0].where;
    expect(where).toMatchObject({ choferId: "chofer-1", estado: "EN_CURSO", finishedAt: null });
    expect(where.fecha.gte.toISOString()).toBe("2026-12-04T03:00:00.000Z");
    expect(where.fecha.lt.toISOString()).toBe("2026-12-05T03:00:00.000Z");
  });

  it("reclama cada envío con avisoProximoAt: null antes de avisar", async () => {
    mocks.rutaFindMany.mockResolvedValue([
      ruta([
        { id: "a", orden: 1 },
        { id: "b", orden: 2 },
        { id: "c", orden: 3 },
        { id: "d", orden: 4 },
      ]),
    ]);
    mocks.envioUpdateMany.mockResolvedValue({ count: 1 });

    const res = await avisarParadasProximas("chofer-1");

    expect(mocks.envioUpdateMany).toHaveBeenCalledTimes(3);
    for (const call of mocks.envioUpdateMany.mock.calls) {
      expect(call[0].where).toMatchObject({
        estado: "EN_CAMINO",
        avisoProximoAt: null,
        rutaId: { in: ["ruta-1"] },
      });
      expect(call[0].data.avisoProximoAt).toBeInstanceOf(Date);
    }
    expect(mocks.email.mock.calls).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
    expect(res.avisados.map((a) => [a.envioId, a.email, a.whatsapp])).toEqual([
      ["a", "enviado", "omitido"],
      ["b", "enviado", "omitido"],
      ["c", "enviado", "omitido"],
    ]);
  });

  it("si otra llamada ya reclamó el envío (count 0), no manda nada", async () => {
    mocks.rutaFindMany.mockResolvedValue([ruta([{ id: "a", orden: 1 }])]);
    mocks.envioUpdateMany.mockResolvedValue({ count: 0 });

    const res = await avisarParadasProximas("chofer-1");

    expect(res.avisados).toEqual([]);
    expect(mocks.email).not.toHaveBeenCalled();
    expect(mocks.whatsapp).not.toHaveBeenCalled();
  });

  it("no consulta ni reclama si todos los del top ya fueron avisados", async () => {
    const ya = new Date();
    mocks.rutaFindMany.mockResolvedValue([
      ruta([
        { id: "a", orden: 1, avisoProximoAt: ya },
        { id: "b", orden: 2, avisoProximoAt: ya },
        { id: "c", orden: 3, avisoProximoAt: ya },
        { id: "d", orden: 4 },
      ]),
    ]);
    const res = await avisarParadasProximas("chofer-1");
    expect(res.avisados).toEqual([]);
    expect(mocks.envioUpdateMany).not.toHaveBeenCalled();
  });

  it("un canal que falla no corta el resto (queda registrado como error)", async () => {
    mocks.rutaFindMany.mockResolvedValue([
      ruta([
        { id: "a", orden: 1 },
        { id: "b", orden: 2 },
      ]),
    ]);
    mocks.envioUpdateMany.mockResolvedValue({ count: 1 });
    mocks.email.mockRejectedValueOnce(new Error("smtp caído"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const res = await avisarParadasProximas("chofer-1");

    expect(res.avisados.map((a) => [a.envioId, a.email])).toEqual([
      ["a", "error"],
      ["b", "enviado"],
    ]);
    spy.mockRestore();
  });
});
