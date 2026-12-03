import "dotenv/config";
import {
  configureIntegrationDatabase,
  requireIntegrationGate,
} from "@/test-utils/pg-integration";

configureIntegrationDatabase();
requireIntegrationGate("ML_PG_INTEGRATION");

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";import { encryptSecret } from "@/lib/integraciones/crypto";
import type { MercadolibreNotification } from "@/lib/mercadolibre/client";
import { syncMercadolibreEnvioFromShipment } from "@/lib/mercadolibre/state-sync";

/**
 * Integración Postgres real del processor de estados ML.
 * Requiere INTEGRATION_DATABASE_URL (local) o CI + Postgres localhost.
 * Ver src/lib/mercadolibre/README.md
 */
const PREFIX = `ml-state-${Date.now()}`;const SHIPMENT_ID = 9_000_001;
const STORE_ID = `${PREFIX}-store`;

function shipmentNotification(sent: string): MercadolibreNotification {
  return {
    resource: `/shipments/${SHIPMENT_ID}`,
    user_id: 1,
    topic: "shipments",
    sent,
    attempts: 1,
  };
}

async function pushShipmentEvent(input: {
  integracionId: string;
  envioId: string;
  sent: string;
  status: string;
  substatus?: string;
}) {
  await syncMercadolibreEnvioFromShipment({
    integracionId: input.integracionId,
    shipment: {
      id: SHIPMENT_ID,
      status: input.status,
      substatus: input.substatus,
      logistic_type: "self_service",
      order_id: 1001,
    },
    notification: shipmentNotification(input.sent),
  });
  return prisma.envio.findUniqueOrThrow({
    where: { id: input.envioId },
    select: {
      id: true,
      estado: true,
      mlLastEventSortKey: true,
      mlLastStatus: true,
      mlLastSubstatus: true,
    },
  });
}

describe("mercadolibre postgres state-sync", () => {  let logisticaId = "";
  let clienteId = "";
  let integracionId = "";
  let envioId = "";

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
      data: { logisticaId, nombre: `${PREFIX}-cli` },
    });
    clienteId = cliente.id;

    const integracion = await prisma.integracion.create({
      data: {
        clienteId,
        plataforma: "MERCADOLIBRE",
        storeId: STORE_ID,
        storeName: "Muff test",
        accessToken: encryptSecret("ml-preflight-token"),
        activa: true,
      },
    });
    integracionId = integracion.id;

    const envio = await prisma.envio.create({
      data: {
        clienteId,
        integracionId,
        origen: "MERCADOLIBRE",
        externalId: "1001",
        destinatario: "Comprador test",
        direccion: "Calle Falsa 123, CABA",
        mlShipmentId: String(SHIPMENT_ID),
        estado: "ASIGNADO",
      },
    });
    envioId = envio.id;
  }, 60_000);

  afterAll(async () => {
    if (!envioId) return;
    try {
      await prisma.mercadolibreWebhookEffect.deleteMany({ where: { envioId } });
      await prisma.eventoEnvio.deleteMany({ where: { envioId } });
      await prisma.envio.deleteMany({ where: { clienteId } });
      await prisma.integracion.deleteMany({ where: { clienteId } });
      await prisma.cliente.deleteMany({ where: { id: clienteId } });
      await prisma.logistica.deleteMany({ where: { id: logisticaId } });
    } catch {
      // best-effort cleanup
    }
  }, 60_000);

  it("secuencia Flex reintento persiste EN_CAMINO tras FALLIDO y termina ENTREGADO", async () => {
    let row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T10:00:00.000Z",
      status: "shipped",
    });
    expect(row.estado).toBe("EN_CAMINO");

    row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T11:00:00.000Z",
      status: "not_delivered",
      substatus: "receiver_absent",
    });
    expect(row.estado).toBe("FALLIDO");
    expect(row.mlLastSubstatus).toBe("receiver_absent");

    row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T12:00:00.000Z",
      status: "shipped",
    });
    expect(row.estado).toBe("EN_CAMINO");

    row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T13:00:00.000Z",
      status: "delivered",
    });
    expect(row.estado).toBe("ENTREGADO");

    const eventos = await prisma.eventoEnvio.findMany({
      where: { envioId },
      orderBy: { createdAt: "asc" },
      select: { estado: true },
    });
    expect(eventos.map((e) => e.estado)).toEqual([
      "EN_CAMINO",
      "FALLIDO",
      "EN_CAMINO",
      "ENTREGADO",
    ]);
  });

  it("evento viejo no muta estado persistido", async () => {
    await prisma.mercadolibreWebhookEffect.deleteMany({ where: { envioId } });
    await prisma.eventoEnvio.deleteMany({ where: { envioId } });
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        estado: "ENTREGADO",
        mlLastEventSortKey: "1724841600000|1",
        mlLastStatus: "delivered",
        mlLastSubstatus: null,
      },
    });

    const row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T10:00:00.000Z",
      status: "shipped",
    });

    expect(row.estado).toBe("ENTREGADO");

    const effects = await prisma.mercadolibreWebhookEffect.count({
      where: { envioId },
    });
    expect(effects).toBe(0);
  });

  it("replay del mismo evento 3 veces produce un solo efecto en DB", async () => {
    await prisma.mercadolibreWebhookEffect.deleteMany({ where: { envioId } });
    await prisma.eventoEnvio.deleteMany({ where: { envioId } });
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        estado: "ASIGNADO",
        mlLastEventSortKey: null,
        mlLastStatus: null,
        mlLastSubstatus: null,
      },
    });

    const sent = "2026-08-28T14:00:00.000Z";
    for (let i = 0; i < 3; i++) {
      await pushShipmentEvent({
        integracionId,
        envioId,
        sent,
        status: "shipped",
      });
    }

    const [row, effects, eventos] = await Promise.all([
      prisma.envio.findUniqueOrThrow({ where: { id: envioId } }),
      prisma.mercadolibreWebhookEffect.count({ where: { envioId } }),
      prisma.eventoEnvio.count({ where: { envioId } }),
    ]);

    expect(row.estado).toBe("EN_CAMINO");
    expect(effects).toBe(1);
    expect(eventos).toBe(1);
  });

  it("secuencia desordenada: delivered primero, shipped viejo después → ENTREGADO", async () => {
    await prisma.mercadolibreWebhookEffect.deleteMany({ where: { envioId } });
    await prisma.eventoEnvio.deleteMany({ where: { envioId } });
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        estado: "ASIGNADO",
        mlLastEventSortKey: null,
      },
    });

    await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T12:00:00.000Z",
      status: "delivered",
    });
    await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T10:00:00.000Z",
      status: "shipped",
    });

    const row = await prisma.envio.findUniqueOrThrow({ where: { id: envioId } });
    expect(row.estado).toBe("ENTREGADO");
  });

  it("status no mapeado en EN_CAMINO alerta sin mover estado", async () => {
    await prisma.mercadolibreWebhookEffect.deleteMany({ where: { envioId } });
    await prisma.eventoEnvio.deleteMany({ where: { envioId } });
    await prisma.envio.update({
      where: { id: envioId },
      data: {
        estado: "EN_CAMINO",
        mlLastEventSortKey: "1724841000000|1",
        alertaOperativa: null,
        alertaOperativaAt: null,
      },
    });

    const row = await pushShipmentEvent({
      integracionId,
      envioId,
      sent: "2026-08-28T15:00:00.000Z",
      status: "returned",
      substatus: "valor_visto_solo_en_piloto",
    });

    expect(row.estado).toBe("EN_CAMINO");
    const full = await prisma.envio.findUniqueOrThrow({ where: { id: envioId } });
    expect(full.alertaOperativa).toMatch(/ML status no mapeado/);
    expect(full.mlLastStatus).toBe("returned");
    expect(full.mlLastSubstatus).toBe("valor_visto_solo_en_piloto");
  });
});
