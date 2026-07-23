import { beforeEach, describe, expect, it, vi } from "vitest";

const { tx, prismaMock } = vi.hoisted(() => {
  const transactionClient = {
    mobileCommand: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    ruta: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    rutaParada: {
      createMany: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    eventoEnvio: { create: vi.fn() },
    envio: { updateMany: vi.fn() },
    operationalConflict: { upsert: vi.fn() },
  };
  return {
    tx: transactionClient,
    prismaMock: {
      $transaction: vi.fn(),
      mobileCommand: { findUnique: vi.fn() },
      ruta: { findFirst: vi.fn(), findMany: vi.fn() },
    },
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { finishDriverRoute, startDriverRoute } from "@/lib/mobile-driver/routes";
import { MobileDriverError } from "@/lib/mobile-driver/errors";

const auth = {
  sessionId: "session-1",
  userId: "user-1",
  choferId: "driver-1",
  logisticaId: "tenant-1",
  deviceId: "device-1",
};

const command = {
  routeId: "route-1",
  expectedVersion: 0,
  clientMutationId: "mutation-1",
  occurredAt: new Date("2026-07-22T15:00:00Z"),
};

function plannedRoute() {
  return {
    id: "route-1",
    choferId: "driver-1",
    estado: "PLANIFICADA" as const,
    startedAt: null,
    finishedAt: null,
    startedByUserId: null,
    version: 0,
    envios: [
      {
        id: "shipment-1",
        orden: 1,
        estado: "ASIGNADO" as const,
      },
    ],
  };
}

function activeRoute() {
  return {
    ...plannedRoute(),
    estado: "EN_CURSO" as const,
    startedAt: new Date("2026-07-22T14:00:00Z"),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (client: typeof tx) => unknown) => callback(tx),
  );
  tx.mobileCommand.findUnique.mockResolvedValue(null);
  tx.mobileCommand.create.mockResolvedValue({ id: "command-1" });
  tx.mobileCommand.update.mockResolvedValue({});
  tx.rutaParada.createMany.mockResolvedValue({ count: 1 });
  tx.rutaParada.updateMany.mockResolvedValue({ count: 1 });
  tx.eventoEnvio.create.mockResolvedValue({});
  tx.envio.updateMany.mockResolvedValue({ count: 1 });
  tx.ruta.updateMany.mockResolvedValue({ count: 1 });
});

describe("startDriverRoute", () => {
  it("does not start a route owned by another driver", async () => {
    tx.ruta.findFirst.mockResolvedValueOnce(null);
    await expect(startDriverRoute(auth, command)).rejects.toMatchObject({
      code: "NOT_FOUND",
    } satisfies Partial<MobileDriverError>);
    expect(tx.ruta.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "route-1", choferId: "driver-1" },
      }),
    );
  });

  it("prevents a second active route inside the transaction", async () => {
    tx.ruta.findFirst
      .mockResolvedValueOnce(plannedRoute())
      .mockResolvedValueOnce({ id: "route-2" });
    await expect(startDriverRoute(auth, command)).rejects.toMatchObject({
      code: "ACTIVE_ROUTE_EXISTS",
    } satisfies Partial<MobileDriverError>);
    expect(tx.mobileCommand.create).not.toHaveBeenCalled();
  });

  it("rejects stale optimistic versions", async () => {
    tx.ruta.findFirst.mockResolvedValueOnce({ ...plannedRoute(), version: 2 });
    await expect(startDriverRoute(auth, command)).rejects.toMatchObject({
      code: "VERSION_CONFLICT",
    } satisfies Partial<MobileDriverError>);
  });

  it("rejects a concurrent update that wins after the initial read", async () => {
    tx.ruta.findFirst
      .mockResolvedValueOnce(plannedRoute())
      .mockResolvedValueOnce(null);
    tx.ruta.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(startDriverRoute(auth, command)).rejects.toMatchObject({
      code: "VERSION_CONFLICT",
    } satisfies Partial<MobileDriverError>);
  });

  it("returns the stored result for an idempotent retry", async () => {
    tx.mobileCommand.findUnique.mockResolvedValueOnce({
      type: "START_ROUTE",
      rutaId: "route-1",
      status: "APPLIED",
      result: {
        routeId: "route-1",
        state: "EN_CURSO",
        version: 1,
        startedAt: "2026-07-22T15:00:00.000Z",
        finishedAt: null,
      },
    });

    const result = await startDriverRoute(auth, command);
    expect(result).toMatchObject({ routeId: "route-1", idempotent: true });
    expect(tx.ruta.findFirst).not.toHaveBeenCalled();
    expect(tx.mobileCommand.create).not.toHaveBeenCalled();
  });

  it("rejects reuse of an idempotency key for a different command", async () => {
    tx.mobileCommand.findUnique.mockResolvedValueOnce({
      type: "FINISH_ROUTE",
      rutaId: "route-1",
      status: "APPLIED",
      result: null,
    });
    await expect(startDriverRoute(auth, command)).rejects.toMatchObject({
      code: "IDEMPOTENCY_CONFLICT",
    } satisfies Partial<MobileDriverError>);
  });

  it("materializes legacy stops and mirrors EN_CAMINO for web compatibility", async () => {
    tx.ruta.findFirst
      .mockResolvedValueOnce(plannedRoute())
      .mockResolvedValueOnce(null);

    const result = await startDriverRoute(auth, command);
    expect(result).toMatchObject({ state: "EN_CURSO", version: 1 });
    expect(tx.rutaParada.createMany).toHaveBeenCalled();
    expect(tx.envio.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { estado: "EN_CAMINO" } }),
    );
    expect(tx.ruta.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "route-1", version: 0 },
        data: expect.objectContaining({ version: { increment: 1 } }),
      }),
    );
  });
});

describe("finishDriverRoute", () => {
  it("does not finish with assigned or en-route stops", async () => {
    tx.ruta.findFirst.mockResolvedValueOnce(activeRoute());
    tx.rutaParada.findMany.mockResolvedValueOnce([
      { id: "stop-1", estado: "EN_CAMINO", envio: { estado: "EN_CAMINO" } },
    ]);

    await expect(finishDriverRoute(auth, command)).rejects.toMatchObject({
      code: "OPEN_STOPS",
      details: { count: 1 },
    } satisfies Partial<MobileDriverError>);
    expect(tx.ruta.updateMany).not.toHaveBeenCalled();
  });

  it("finishes when every stop is terminal", async () => {
    tx.ruta.findFirst.mockResolvedValueOnce(activeRoute());
    tx.rutaParada.findMany.mockResolvedValueOnce([
      { id: "stop-1", estado: "ENTREGADA", envio: { estado: "ENTREGADO" } },
      { id: "stop-2", estado: "FALLIDA", envio: { estado: "FALLIDO" } },
      { id: "stop-3", estado: "CANCELADA", envio: { estado: "REPROGRAMADO" } },
    ]);

    const result = await finishDriverRoute(auth, command);
    expect(result).toMatchObject({ state: "FINALIZADA", version: 1 });
    expect(tx.ruta.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "route-1", version: 0 },
        data: expect.objectContaining({ estado: "FINALIZADA" }),
      }),
    );
  });
});
