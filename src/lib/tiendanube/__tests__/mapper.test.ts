import { afterEach, describe, expect, it } from "vitest";
import {
  signTiendanubeWebhookBody,
  verifyTiendanubeWebhookHmac,
} from "@/lib/tiendanube/hmac";
import {
  canHardCancelEnvio,
  needsCancelAlert,
  isTerminalEstado,
} from "@/lib/tiendanube/cancel-rules";
import { mapTiendanubeOrderToEnvio, isMapSkip } from "@/lib/tiendanube/mapper";
import { tiendanubeShippingSkip } from "@/lib/tiendanube/shipping-filter";
import { normalizeFulfillmentKey } from "@/lib/tiendanube/results";
import type { TiendanubeOrder } from "@/lib/tiendanube/client";

const SECRET = "test-app-secret-tn";

const baseOrder: TiendanubeOrder = {
  id: 1001,
  number: 42,
  payment_status: "paid",
  shipping_pickup_type: "ship",
  shipping_option: "Envío mismo día",
  shipping_address: {
    name: "María López",
    address: "Av. Corrientes",
    number: "1234",
    city: "CABA",
    province: "Buenos Aires",
    zipcode: "1043",
    country: "AR",
    phone: "11 5555-1234",
  },
  products: [{ name: "Remera", quantity: 2 }],
};

describe("verifyTiendanubeWebhookHmac", () => {
  it("acepta firma válida", () => {
    const body = JSON.stringify({ store_id: 1, event: "order/paid", id: 9 });
    const sig = signTiendanubeWebhookBody(body, SECRET);
    expect(verifyTiendanubeWebhookHmac(body, sig, SECRET)).toBe(true);
  });

  it("rechaza firma inválida", () => {
    const body = JSON.stringify({ store_id: 1, event: "order/paid", id: 9 });
    expect(verifyTiendanubeWebhookHmac(body, "deadbeef", SECRET)).toBe(false);
  });

  it("rechaza header ausente", () => {
    expect(verifyTiendanubeWebhookHmac("{}", null, SECRET)).toBe(false);
    expect(verifyTiendanubeWebhookHmac("{}", undefined, SECRET)).toBe(false);
  });

  it("rechaza sin secret", () => {
    const body = "{}";
    const sig = signTiendanubeWebhookBody(body, SECRET);
    expect(verifyTiendanubeWebhookHmac(body, sig, "")).toBe(false);
  });
});

describe("cancel-rules", () => {
  it("hard cancel solo pendiente sin ruta", () => {
    expect(
      canHardCancelEnvio({ estado: "PENDIENTE", rutaId: null }),
    ).toBe(true);
    expect(
      canHardCancelEnvio({ estado: "PENDIENTE", rutaId: "r1" }),
    ).toBe(false);
    expect(
      canHardCancelEnvio({ estado: "ASIGNADO", rutaId: null }),
    ).toBe(false);
  });

  it("alerta si asignado / en ruta", () => {
    expect(needsCancelAlert({ estado: "ASIGNADO", rutaId: null })).toBe(true);
    expect(needsCancelAlert({ estado: "EN_CAMINO", rutaId: "r1" })).toBe(true);
    expect(needsCancelAlert({ estado: "PENDIENTE", rutaId: null })).toBe(false);
    expect(needsCancelAlert({ estado: "ENTREGADO", rutaId: null })).toBe(false);
  });

  it("terminal no retrocede", () => {
    expect(isTerminalEstado("ENTREGADO")).toBe(true);
    expect(isTerminalEstado("CANCELADO")).toBe(true);
    expect(isTerminalEstado("PENDIENTE")).toBe(false);
  });
});

describe("fulfillment key", () => {
  it("usa vacío estable sin FO", () => {
    expect(normalizeFulfillmentKey(null)).toBe("");
    expect(normalizeFulfillmentKey(undefined)).toBe("");
    expect(normalizeFulfillmentKey("fo-1")).toBe("fo-1");
  });
});

describe("tiendanubeShippingSkip", () => {
  const prev = process.env.TIENDANUBE_IMPORT_ALL_SHIPPING;

  afterEach(() => {
    if (prev === undefined) delete process.env.TIENDANUBE_IMPORT_ALL_SHIPPING;
    else process.env.TIENDANUBE_IMPORT_ALL_SHIPPING = prev;
  });

  it("default: trae Correo Argentino y pickup (bandeja elige)", () => {
    delete process.env.TIENDANUBE_IMPORT_ALL_SHIPPING;
    expect(
      tiendanubeShippingSkip({
        ...baseOrder,
        shipping_carrier_name: "Correo Argentino",
      }),
    ).toBeNull();
    expect(
      tiendanubeShippingSkip({
        ...baseOrder,
        shipping_pickup_type: "pickup",
      }),
    ).toBeNull();
  });

  it("con filtro ON omite retiro en tienda", () => {
    process.env.TIENDANUBE_IMPORT_ALL_SHIPPING = "false";
    const r = tiendanubeShippingSkip({
      ...baseOrder,
      shipping_pickup_type: "pickup",
    });
    expect(r?.code).toBe("IGNORED_PICKUP");
  });

  it("con filtro ON omite correo argentino", () => {
    process.env.TIENDANUBE_IMPORT_ALL_SHIPPING = "false";
    const r = tiendanubeShippingSkip({
      ...baseOrder,
      shipping_carrier_name: "Correo Argentino",
      shipping_option: "Paquete a domicilio",
    });
    expect(r?.code).toBe("IGNORED_EXTERNAL_CARRIER");
  });

  it("deja pasar envío propio", () => {
    process.env.TIENDANUBE_IMPORT_ALL_SHIPPING = "false";
    expect(tiendanubeShippingSkip(baseOrder)).toBeNull();
  });
});

describe("mapTiendanubeOrderToEnvio", () => {
  it("mapea pedido pagado con dirección", () => {
    const r = mapTiendanubeOrderToEnvio(baseOrder);
    expect(isMapSkip(r)).toBe(false);
    if (isMapSkip(r)) return;
    expect(r.destinatario).toBe("María López");
    expect(r.direccion).toContain("Av. Corrientes");
    expect(r.externalFulfillmentId).toBe("");
    expect(r.externalOrderNumber).toBe("42");
  });

  it("mapea FO destination.street cuando order.shipping_address vacío", () => {
    const r = mapTiendanubeOrderToEnvio(
      {
        ...baseOrder,
        shipping_address: {
          city: "No informado",
          province: "No informado",
          country: "AR",
        },
      },
      {
        id: "fo-ship-1",
        status: "UNPACKED",
        recipient: { name: "Juan Pérez", phone: "111" },
        destination: {
          street: "Av. Santa Fe",
          number: "1200",
          city: "CABA",
          province: { code: "AR-C", name: "Ciudad Autónoma de Buenos Aires" },
          country: { code: "AR", name: "Argentina" },
          zipcode: "1059",
        },
        shipping: { type: "ship", option: { name: "Envío a domicilio" } },
      },
    );
    expect(isMapSkip(r)).toBe(false);
    if (isMapSkip(r)) return;
    expect(r.destinatario).toBe("Juan Pérez");
    expect(r.direccion).toContain("Av. Santa Fe");
    expect(r.direccion).toContain("1200");
    expect(r.externalFulfillmentId).toBe("fo-ship-1");
    expect(r.notasEntrega).toMatch(/Envío a domicilio/);
  });

  it("mapea FO distinto por fulfillment", () => {
    const r = mapTiendanubeOrderToEnvio(baseOrder, {
      id: "fo-aaa",
      status: "UNPACKED",
    });
    expect(isMapSkip(r)).toBe(false);
    if (isMapSkip(r)) return;
    expect(r.externalFulfillmentId).toBe("fo-aaa");
  });

  it("omite pedido sin pago", () => {
    const r = mapTiendanubeOrderToEnvio({
      ...baseOrder,
      payment_status: "pending",
    });
    expect(isMapSkip(r)).toBe(true);
    if (!isMapSkip(r)) return;
    expect(r.skipCode).toBe("IGNORED_NOT_PAID");
  });

  it("requiere corrección sin dirección", () => {
    const r = mapTiendanubeOrderToEnvio({
      ...baseOrder,
      shipping_address: {
        city: "No informado",
        province: "No informado",
        country: "AR",
      },
    });
    expect(isMapSkip(r)).toBe(true);
    if (!isMapSkip(r)) return;
    expect(r.skipCode).toBe("REQUIRES_ADDRESS_CORRECTION");
  });

  it("dos FO producen claves distintas", () => {
    const a = mapTiendanubeOrderToEnvio(baseOrder, { id: "fo-1" });
    const b = mapTiendanubeOrderToEnvio(baseOrder, { id: "fo-2" });
    expect(isMapSkip(a)).toBe(false);
    expect(isMapSkip(b)).toBe(false);
    if (isMapSkip(a) || isMapSkip(b)) return;
    expect(a.externalFulfillmentId).not.toBe(b.externalFulfillmentId);
    expect(a.externalId).toBe(b.externalId);
  });
});
