import { afterEach, describe, expect, it } from "vitest";
import { mapMercadolibreOrderToEnvio } from "@/lib/mercadolibre/mapper";
import type {
  MercadolibreOrder,
  MercadolibreShipment,
} from "@/lib/mercadolibre/client";

const order = {
  id: 100,
  status: "paid",
  buyer: { nickname: "buyer1" },
  order_items: [{ quantity: 1, item: { title: "Remera" } }],
} as MercadolibreOrder;

const shipmentBase = {
  id: 200,
  status: "ready_to_ship",
  logistic_type: "drop_off",
  receiver_address: {
    receiver_name: "Ana",
    street_name: "Calle Falsa",
    street_number: "123",
    city: { name: "CABA" },
    state: { name: "CABA" },
    zip_code: "1000",
  },
} as MercadolibreShipment;

describe("mapMercadolibreOrderToEnvio import-all", () => {
  const prev = process.env.MERCADOLIBRE_FLEX_ONLY;

  afterEach(() => {
    if (prev === undefined) delete process.env.MERCADOLIBRE_FLEX_ONLY;
    else process.env.MERCADOLIBRE_FLEX_ONLY = prev;
  });

  it("default: trae no-Flex a bandeja", () => {
    delete process.env.MERCADOLIBRE_FLEX_ONLY;
    const r = mapMercadolibreOrderToEnvio({ order, shipment: shipmentBase });
    expect("skipReason" in r).toBe(false);
    if ("skipReason" in r) return;
    expect(r.destinatario).toBe("Ana");
    expect(r.direccion).toContain("Calle Falsa");
  });

  it("FLEX_ONLY=true: omite no-Flex", () => {
    process.env.MERCADOLIBRE_FLEX_ONLY = "true";
    const r = mapMercadolibreOrderToEnvio({ order, shipment: shipmentBase });
    expect("skipReason" in r).toBe(true);
    if (!("skipReason" in r)) return;
    expect(r.skipReason).toMatch(/No es Flex/);
  });
});
