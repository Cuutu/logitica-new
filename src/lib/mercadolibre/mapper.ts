import {
  isMercadolibreImportAllShipping,
  MERCADOLIBRE_FLEX_LOGISTIC_TYPE,
} from "@/lib/mercadolibre/config";
import type {
  MercadolibreOrder,
  MercadolibreShipment,
  MercadolibreUser,
} from "@/lib/mercadolibre/client";

function clean(value: string | null | undefined) {
  if (!value?.trim()) return null;
  return value.trim();
}

export function formatMercadolibreAddress(
  addr: MercadolibreShipment["receiver_address"],
): string | null {
  if (!addr) return null;

  const street = [
    clean(addr.street_name),
    clean(addr.street_number),
  ]
    .filter(Boolean)
    .join(" ");

  const line = clean(addr.address_line);
  const base = street || line;

  const parts = [
    base,
    clean(addr.comment ?? undefined),
    clean(addr.city?.name),
    clean(addr.state?.name),
    clean(addr.zip_code),
    "Argentina",
  ].filter(Boolean) as string[];

  if (!parts.length) return null;
  return parts.join(", ");
}

export type MappedMercadolibreEnvio = {
  externalId: string;
  destinatario: string;
  telefono: string | null;
  email: string | null;
  direccion: string;
  lat: number | null;
  lng: number | null;
  notasEntrega: string | null;
};

export type MapMercadolibreResult =
  | MappedMercadolibreEnvio
  | { skipReason: string };

export function isMercadolibreFlexShipment(shipment: MercadolibreShipment) {
  return shipment.logistic_type === MERCADOLIBRE_FLEX_LOGISTIC_TYPE;
}

export function mapMercadolibreOrderToEnvio(input: {
  order: MercadolibreOrder;
  shipment: MercadolibreShipment;
}): MapMercadolibreResult {
  const { order, shipment } = input;
  const externalId = String(order.id);

  if (order.status === "cancelled" || order.cancel_detail) {
    return { skipReason: "Pedido cancelado" };
  }

  if (order.status !== "paid") {
    return { skipReason: `Estado pedido: ${order.status}` };
  }

  if (
    !isMercadolibreImportAllShipping() &&
    !isMercadolibreFlexShipment(shipment)
  ) {
    return {
      skipReason: `No es Flex (${shipment.logistic_type})`,
    };
  }

  const cancelledShipment = ["cancelled", "not_delivered"].includes(
    shipment.status,
  );
  if (cancelledShipment) {
    return { skipReason: `Envío ML: ${shipment.status}` };
  }

  const direccion = formatMercadolibreAddress(shipment.receiver_address);
  if (!direccion) {
    return { skipReason: "Sin dirección de envío" };
  }

  const addr = shipment.receiver_address;
  const buyer = order.buyer;

  const destinatario =
    clean(addr?.receiver_name) ||
    [clean(buyer?.first_name), clean(buyer?.last_name)]
      .filter(Boolean)
      .join(" ") ||
    clean(buyer?.nickname) ||
    "Cliente Mercado Libre";

  const phoneFromAddr = clean(addr?.receiver_phone);
  const phoneFromBuyer = buyer?.phone
    ? [buyer.phone.area_code, buyer.phone.number]
        .filter(Boolean)
        .join("")
    : null;
  const telefono = phoneFromAddr || phoneFromBuyer || null;

  const productos =
    order.order_items
      ?.slice(0, 5)
      .map((i) => `${i.quantity ?? 1}× ${i.item?.title ?? "Producto"}`)
      .join(" · ") ?? "";

  const logisticLabel = shipment.logistic_type
    ? `Tipo: ${shipment.logistic_type}`
    : null;

  const notasParts = [
    `ML #${order.id}`,
    shipment.shipping_option?.name
      ? `Envío: ${shipment.shipping_option.name}`
      : null,
    logisticLabel,
    productos,
    order.comments ? `Nota: ${order.comments}` : null,
    `Shipment ${shipment.id}`,
  ].filter(Boolean);

  const lat =
    typeof addr?.latitude === "number" && addr.latitude !== 0
      ? addr.latitude
      : null;
  const lng =
    typeof addr?.longitude === "number" && addr.longitude !== 0
      ? addr.longitude
      : null;

  return {
    externalId,
    destinatario,
    telefono,
    email: null,
    direccion,
    lat,
    lng,
    notasEntrega: notasParts.join(" · ") || null,
  };
}

export function mercadolibreStoreLabel(user: MercadolibreUser) {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
  return name || user.nickname || `ML ${user.id}`;
}
