import { describe, expect, it } from "vitest";
import { mapTiendanubeOrderToEnvio } from "@/lib/tiendanube/mapper";
import { tiendanubeShippingSkipReason } from "@/lib/tiendanube/shipping-filter";
import type { TiendanubeOrder } from "@/lib/tiendanube/client";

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

describe("tiendanubeShippingSkipReason", () => {
  it("omite retiro en tienda", () => {
    expect(
      tiendanubeShippingSkipReason({
        ...baseOrder,
        shipping_pickup_type: "pickup",
      }),
    ).toBe("Retiro en tienda");
  });

  it("omite correo argentino", () => {
    expect(
      tiendanubeShippingSkipReason({
        ...baseOrder,
        shipping_carrier_name: "Correo Argentino",
        shipping_option: "Paquete a domicilio",
      }),
    ).toMatch(/Carrier externo/);
  });

  it("deja pasar envío propio", () => {
    expect(tiendanubeShippingSkipReason(baseOrder)).toBeNull();
  });
});

describe("mapTiendanubeOrderToEnvio", () => {
  it("mapea pedido pagado con dirección", () => {
    const r = mapTiendanubeOrderToEnvio(baseOrder);
    expect("skipReason" in r).toBe(false);
    if ("skipReason" in r) return;
    expect(r.destinatario).toBe("María López");
    expect(r.direccion).toContain("Av. Corrientes");
    expect(r.telefono).toBe("11 5555-1234");
    expect(r.notasEntrega).toContain("Tiendanube #42");
  });

  it("omite pedido sin pago", () => {
    const r = mapTiendanubeOrderToEnvio({
      ...baseOrder,
      payment_status: "pending",
    });
    expect(r).toEqual({ skipReason: "Pago: pending" });
  });

  it("omite sin dirección usable", () => {
    const r = mapTiendanubeOrderToEnvio({
      ...baseOrder,
      shipping_address: {
        city: "No informado",
        province: "No informado",
        country: "AR",
      },
    });
    expect(r).toEqual({ skipReason: "Sin dirección de envío" });
  });
});
