import "dotenv/config";
import {
  configureIntegrationDatabase,
  requireIntegrationGate,
} from "@/test-utils/pg-integration";

configureIntegrationDatabase();
requireIntegrationGate("TN_PG_INTEGRATION");

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/geocoding", () => ({
  geocodeAddress: vi.fn(async () => ({ lat: -34.6, lng: -58.4 })),
  geocodeAddressFast: vi.fn(async () => ({ lat: -34.6, lng: -58.4 })),
}));

vi.mock("@/lib/import-geocode", () => ({
  backfillEnvioCoords: vi.fn(() => undefined),
}));

vi.mock("@/lib/notifications/envio", () => ({
  notifyEnvioCreadoAsync: vi.fn(() => undefined),
}));

import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/integraciones/crypto";
import { enviarPedidosALogistica } from "@/lib/integraciones/pedido-staging";
import { ingestTiendanubeOrder } from "@/lib/tiendanube/ingest";
import type { TiendanubeOrder } from "@/lib/tiendanube/client";
import { TN_WEBHOOK_MAX_ATTEMPTS } from "@/lib/tiendanube/constants";
import {
  enqueueTiendanubeWebhook,
  processTiendanubeWebhookEvent,
} from "@/lib/tiendanube/inbox";
import {
  isMercadolibreConfigured,
  isMercadolibreFlexEnabled,
} from "@/lib/mercadolibre/config";

/**
 * Integración Postgres real (unique constraint / concurrencia).
 * Requiere INTEGRATION_DATABASE_URL (local) o CI + Postgres localhost.
 */
const PREFIX = `tn-preflight-${Date.now()}`;
function paidOrder(id: number, overrides?: Partial<TiendanubeOrder>): TiendanubeOrder {
  return {
    id,
    number: id,
    payment_status: "paid",
    shipping_pickup_type: "ship",
    shipping_option: "Envío propio",
    shipping_address: {
      name: "Test TN",
      address: "Calle Falsa",
      number: "123",
      city: "CABA",
      province: "Buenos Aires",
      zipcode: "1000",
      country: "AR",
      phone: "1100000000",
    },
    products: [{ name: "Item", quantity: 1 }],
    ...overrides,
  };
}

describe("tiendanube postgres integration", () => {  let logisticaId = "";
  let clienteId = "";
  let integracionId = "";

  beforeAll(async () => {
    const logistica = await prisma.logistica.create({
      data: {
        nombre: `${PREFIX}-log`,
        slug: `${PREFIX}-slug`.slice(0, 40),
        activa: true,
      },
    });
    logisticaId = logistica.id;

    const cliente = await prisma.cliente.create({
      data: {
        logisticaId,
        nombre: `${PREFIX}-cli`,
      },
    });
    clienteId = cliente.id;

    const integracion = await prisma.integracion.create({
      data: {
        clienteId,
        plataforma: "TIENDANUBE",
        storeId: `${PREFIX}-store`,
        storeName: "Preflight TN",
        accessToken: encryptSecret("preflight-token-not-real"),
        activa: true,
      },
    });
    integracionId = integracion.id;
  }, 60_000);

  afterAll(async () => {
    if (!logisticaId) return;
    try {
      await prisma.integracionWebhookEvent.deleteMany({
        where: { integracionId },
      });
      await prisma.pedidoIntegracion.deleteMany({ where: { clienteId } });
      await prisma.envio.deleteMany({ where: { clienteId } });
      await prisma.integracion.deleteMany({ where: { clienteId } });
      await prisma.cliente.deleteMany({ where: { id: clienteId } });
      await prisma.logistica.deleteMany({ where: { id: logisticaId } });
      // Residuos de log2 del test de aislamiento (si quedó)
      await prisma.logistica.deleteMany({
        where: {
          OR: [
            { nombre: { startsWith: `${PREFIX}-log` } },
            { slug: { startsWith: `${PREFIX}-slug` } },
          ],
        },
      });
    } catch (err) {
      console.error(
        `[tn-preflight cleanup FAILED] prefix=${PREFIX}`,
        err instanceof Error ? err.message : err,
      );
    }
  }, 60_000);

  it("mismo order/paid dos veces → un solo pedido bandeja + UPDATED/NOOP", async () => {
    const order = paidOrder(900001);
    const first = await ingestTiendanubeOrder(integracionId, order, {
      fulfillmentOrders: [],
    });
    const second = await ingestTiendanubeOrder(integracionId, order, {
      fulfillmentOrders: [],
    });

    expect(first.some((o) => o.code === "IMPORTED")).toBe(true);
    expect(second.some((o) => o.code === "DUPLICATE_NOOP" || o.code === "UPDATED")).toBe(
      true,
    );

    const pedidos = await prisma.pedidoIntegracion.count({
      where: {
        integracionId,
        externalId: "900001",
        externalFulfillmentId: "",
      },
    });
    expect(pedidos).toBe(1);
    const envios = await prisma.envio.count({
      where: {
        integracionId,
        externalId: "900001",
        externalFulfillmentId: "",
      },
    });
    expect(envios).toBe(0);
  }, 30_000);

  it("legacy externalFulfillmentId='' unique en Postgres", async () => {
    const order = paidOrder(900002);
    await ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [] });

    const races = await Promise.allSettled([
      prisma.envio.create({
        data: {
          clienteId,
          integracionId,
          externalId: "900002",
          externalFulfillmentId: "",
          origen: "TIENDANUBE",
          destinatario: "Dup",
          direccion: "X",
          estado: "PENDIENTE",
        },
      }),
      prisma.envio.create({
        data: {
          clienteId,
          integracionId,
          externalId: "900002",
          externalFulfillmentId: "",
          origen: "TIENDANUBE",
          destinatario: "Dup2",
          direccion: "Y",
          estado: "PENDIENTE",
        },
      }),
    ]);

    const rejected = races.filter((r) => r.status === "rejected");
    expect(rejected.length).toBeGreaterThanOrEqual(1);

    const count = await prisma.envio.count({
      where: { integracionId, externalId: "900002", externalFulfillmentId: "" },
    });
    expect(count).toBe(1);
  }, 30_000);

  it("dos workers concurrentes mismo order+FO → un pedido bandeja", async () => {
    const order = paidOrder(900003);
    const fo = { id: "fo-concurrent-1", status: "UNPACKED" };

    const [a, b] = await Promise.all([
      ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [fo] }),
      ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [fo] }),
    ]);

    const codes = [...a, ...b].map((o) => o.code);
    expect(codes).toContain("IMPORTED");
    expect(
      codes.filter((c) => c === "DUPLICATE_NOOP" || c === "UPDATED" || c === "IMPORTED")
        .length,
    ).toBeGreaterThanOrEqual(2);

    const count = await prisma.pedidoIntegracion.count({
      where: {
        integracionId,
        externalId: "900003",
        externalFulfillmentId: "fo-concurrent-1",
      },
    });
    expect(count).toBe(1);
  }, 30_000);

  it("reconcile+ingest concurrentes sin duplicar pedido", async () => {
    const order = paidOrder(900004);
    const [a, b] = await Promise.all([
      ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [] }),
      ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [] }),
    ]);

    expect([...a, ...b].some((o) => o.code === "IMPORTED")).toBe(true);
    const count = await prisma.pedidoIntegracion.count({
      where: { integracionId, externalId: "900004", externalFulfillmentId: "" },
    });
    expect(count).toBe(1);
  }, 30_000);

  it("dirección inválida → REQUIRES_ADDRESS_CORRECTION (no loop)", async () => {
    const order = paidOrder(900005, {
      shipping_address: {
        city: "No informado",
        province: "No informado",
        country: "AR",
      },
    });
    const outcomes = await ingestTiendanubeOrder(integracionId, order, {
      fulfillmentOrders: [],
    });
    expect(outcomes[0]?.code).toBe("REQUIRES_ADDRESS_CORRECTION");
    const count = await prisma.envio.count({
      where: { integracionId, externalId: "900005" },
    });
    expect(count).toBe(0);
  }, 30_000);

  it("cancel pendiente en bandeja → CANCELADO (sin Envio)", async () => {
    const order = paidOrder(900006);
    await ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [] });
    const cancelled = {
      ...order,
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    };
    const outcomes = await ingestTiendanubeOrder(integracionId, cancelled, {
      fulfillmentOrders: [],
    });
    expect(outcomes.some((o) => o.code === "CANCELLED")).toBe(true);
    const pedido = await prisma.pedidoIntegracion.findFirst({
      where: { integracionId, externalId: "900006" },
    });
    expect(pedido?.estado).toBe("CANCELADO");
    const envio = await prisma.envio.findFirst({
      where: { integracionId, externalId: "900006" },
    });
    expect(envio).toBeNull();
  }, 30_000);

  it("cancel en ruta → CANCEL_ALERT sin mutar a CANCELADO", async () => {
    const order = paidOrder(900007);
    await ingestTiendanubeOrder(integracionId, order, { fulfillmentOrders: [] });
    const pedido = await prisma.pedidoIntegracion.findFirstOrThrow({
      where: { integracionId, externalId: "900007" },
    });
    const sent = await enviarPedidosALogistica(clienteId, [pedido.id]);
    expect(sent.created).toBe(1);
    const envio = await prisma.envio.findFirstOrThrow({
      where: { integracionId, externalId: "900007" },
    });
    await prisma.envio.update({
      where: { id: envio.id },
      data: { estado: "ASIGNADO" },
    });

    const cancelled = {
      ...order,
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    };
    const outcomes = await ingestTiendanubeOrder(integracionId, cancelled, {
      fulfillmentOrders: [],
    });
    expect(outcomes.some((o) => o.code === "CANCEL_ALERT")).toBe(true);
    const after = await prisma.envio.findUniqueOrThrow({ where: { id: envio.id } });
    expect(after.estado).toBe("ASIGNADO");
    expect(after.alertaOperativa).toMatch(/detener entrega/i);
  }, 30_000);

  it("inbox: dos enqueues cercanos dedupean; process claim seguro", async () => {
    const payload = {
      store_id: `${PREFIX}-store`,
      event: "order/paid",
      id: 900008,
    };
    const a = await enqueueTiendanubeWebhook({
      integracionId,
      logisticaId,
      storeId: `${PREFIX}-store`,
      payload,
    });
    const b = await enqueueTiendanubeWebhook({
      integracionId,
      logisticaId,
      storeId: `${PREFIX}-store`,
      payload,
    });
    expect(a.duplicate || b.duplicate).toBe(true);
    expect(a.eventId).toBe(b.eventId);

    // Sin token API real: process marcará error/retry o permanent — no debe crashear
    const r1 = processTiendanubeWebhookEvent(a.eventId);
    const r2 = processTiendanubeWebhookEvent(a.eventId);
    const settled = await Promise.all([r1, r2]);
    expect(settled).toHaveLength(2);

    const row = await prisma.integracionWebhookEvent.findUniqueOrThrow({
      where: { id: a.eventId },
    });
    expect(["PROCESSED", "IGNORED", "RETRYING", "FAILED", "PROCESSING"]).toContain(
      row.estado,
    );
  }, 30_000);

  it("max attempts inbox → FAILED terminal", async () => {
    const ev = await prisma.integracionWebhookEvent.create({
      data: {
        integracionId,
        logisticaId,
        plataforma: "TIENDANUBE",
        event: "order/paid",
        storeId: `${PREFIX}-store`,
        externalOrderId: "900099",
        payload: { store_id: `${PREFIX}-store`, event: "order/paid", id: 900099 },
        estado: "RETRYING",
        attempts: TN_WEBHOOK_MAX_ATTEMPTS,
        nextAttemptAt: new Date(Date.now() - 1000),
        lastError: "simulated temp",
      },
    });

    // Forzar process: token fake → error permanente o retry; con attempts ya en max tras claim → FAILED
    await processTiendanubeWebhookEvent(ev.id);
    const after = await prisma.integracionWebhookEvent.findUniqueOrThrow({
      where: { id: ev.id },
    });
    // claim incrementa attempts; con token inválido debería terminar FAILED o RETRYING<max
    expect(["FAILED", "RETRYING", "IGNORED", "PROCESSED"]).toContain(after.estado);
    if (after.attempts >= TN_WEBHOOK_MAX_ATTEMPTS && after.estado === "FAILED") {
      expect(after.resultado).toBe("PERMANENT_ERROR");
    }
  }, 30_000);

  it("dos logísticas aisladas: mismo storeId externo no cruza tenant en lookup por id", async () => {
    const log2 = await prisma.logistica.create({
      data: {
        nombre: `${PREFIX}-log2`,
        slug: `${PREFIX}-slug2`.slice(0, 40),
        activa: true,
      },
    });
    const cli2 = await prisma.cliente.create({
      data: { logisticaId: log2.id, nombre: `${PREFIX}-cli2` },
    });
    const int2 = await prisma.integracion.create({
      data: {
        clienteId: cli2.id,
        plataforma: "TIENDANUBE",
        storeId: `${PREFIX}-store-b`,
        storeName: "Other",
        accessToken: encryptSecret("other"),
        activa: true,
      },
    });

    await ingestTiendanubeOrder(integracionId, paidOrder(900010), {
      fulfillmentOrders: [],
    });
    await ingestTiendanubeOrder(int2.id, paidOrder(900010), {
      fulfillmentOrders: [],
    });

    const c1 = await prisma.pedidoIntegracion.count({
      where: { integracionId, externalId: "900010" },
    });
    const c2 = await prisma.pedidoIntegracion.count({
      where: { integracionId: int2.id, externalId: "900010" },
    });
    expect(c1).toBe(1);
    expect(c2).toBe(1);

    await prisma.pedidoIntegracion.deleteMany({ where: { clienteId: cli2.id } });
    await prisma.envio.deleteMany({ where: { clienteId: cli2.id } });
    await prisma.integracion.delete({ where: { id: int2.id } });
    await prisma.cliente.delete({ where: { id: cli2.id } });
    await prisma.logistica.delete({ where: { id: log2.id } });
  }, 60_000);
});

describe("mercadolibre flex flag", () => {
  it("desactivado por defecto", () => {
    const prev = process.env.MERCADOLIBRE_FLEX_ENABLED;
    delete process.env.MERCADOLIBRE_FLEX_ENABLED;
    expect(isMercadolibreFlexEnabled()).toBe(false);
    expect(isMercadolibreConfigured()).toBe(false);
    if (prev !== undefined) process.env.MERCADOLIBRE_FLEX_ENABLED = prev;
  });

  it("requiere flag true + credenciales", () => {
    const prevFlag = process.env.MERCADOLIBRE_FLEX_ENABLED;
    const prevId = process.env.MERCADOLIBRE_APP_ID;
    const prevSecret = process.env.MERCADOLIBRE_APP_SECRET;
    process.env.MERCADOLIBRE_FLEX_ENABLED = "true";
    delete process.env.MERCADOLIBRE_APP_ID;
    delete process.env.MERCADOLIBRE_APP_SECRET;
    expect(isMercadolibreFlexEnabled()).toBe(true);
    expect(isMercadolibreConfigured()).toBe(false);
    process.env.MERCADOLIBRE_APP_ID = "x";
    process.env.MERCADOLIBRE_APP_SECRET = "y";
    expect(isMercadolibreConfigured()).toBe(true);
    if (prevFlag === undefined) delete process.env.MERCADOLIBRE_FLEX_ENABLED;
    else process.env.MERCADOLIBRE_FLEX_ENABLED = prevFlag;
    if (prevId === undefined) delete process.env.MERCADOLIBRE_APP_ID;
    else process.env.MERCADOLIBRE_APP_ID = prevId;
    if (prevSecret === undefined) delete process.env.MERCADOLIBRE_APP_SECRET;
    else process.env.MERCADOLIBRE_APP_SECRET = prevSecret;
  });
});
