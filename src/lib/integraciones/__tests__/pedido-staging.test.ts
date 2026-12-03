import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  $transaction: vi.fn(),
  envioFindUnique: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    pedidoIntegracion: {
      findUnique: mocks.findUnique,
      findMany: mocks.findMany,
      create: mocks.create,
      update: mocks.update,
    },
    envio: {
      findUnique: mocks.envioFindUnique,
    },
    $transaction: mocks.$transaction,
  },
}));

vi.mock("@/lib/geocoding", () => ({
  geocodeAddress: vi.fn(async () => ({ lat: -34.6, lng: -58.4 })),
}));

vi.mock("@/lib/import-geocode", () => ({
  backfillEnvioCoords: vi.fn(() => undefined),
}));

vi.mock("@/lib/notifications/envio", () => ({
  notifyEnvioCreadoAsync: vi.fn(() => undefined),
}));

import {
  cancelPedidoStaging,
  enviarPedidosALogistica,
  upsertPedidoStaging,
} from "@/lib/integraciones/pedido-staging";

describe("pedido-staging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upsert crea pedido nuevo", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    mocks.create.mockResolvedValueOnce({
      id: "p1",
      estado: "PENDIENTE_REVISION",
      externalId: "1",
    });

    const result = await upsertPedidoStaging({
      clienteId: "c1",
      integracionId: "i1",
      plataforma: "TIENDANUBE",
      externalId: "1",
      destinatario: "Ana",
      direccion: "Calle 1",
    });

    expect(result.kind).toBe("created");
    expect(mocks.create).toHaveBeenCalledOnce();
  });

  it("cancel solo PENDIENTE_REVISION", async () => {
    mocks.update.mockResolvedValueOnce({});
    expect(
      await cancelPedidoStaging(
        { id: "p1", estado: "PENDIENTE_REVISION" },
        "x",
      ),
    ).toBe("cancelled");
    expect(
      await cancelPedidoStaging({ id: "p2", estado: "ENVIADO" }, "x"),
    ).toBe("noop");
  });

  it("enviar crea Envio y marca ENVIADO", async () => {
    mocks.findMany.mockResolvedValueOnce([
      {
        id: "p1",
        clienteId: "c1",
        integracionId: "i1",
        plataforma: "TIENDANUBE",
        externalId: "42",
        externalFulfillmentId: "",
        externalOrderNumber: "42",
        destinatario: "Ana",
        telefono: null,
        email: null,
        direccion: "Calle 1",
        notasEntrega: null,
        estado: "PENDIENTE_REVISION",
      },
    ]);
    mocks.envioFindUnique.mockResolvedValueOnce(null);
    mocks.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => {
        const tx = {
          envio: {
            create: vi.fn(async () => ({ id: "e1" })),
          },
          pedidoIntegracion: {
            update: vi.fn(async () => ({})),
          },
        };
        return fn(tx);
      },
    );

    const result = await enviarPedidosALogistica("c1", ["p1"]);
    expect(result.created).toBe(1);
    expect(result.envioIds).toEqual(["e1"]);
  });
});
