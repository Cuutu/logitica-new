import type {
  TiendanubeFoDestination,
  TiendanubeFulfillmentOrder,
  TiendanubeNamedRef,
  TiendanubeOrder,
  TiendanubeShippingAddress,
} from "@/lib/tiendanube/client";
import {
  shippingSkipToResultCode,
  tiendanubeShippingSkip,
} from "@/lib/tiendanube/shipping-filter";
import {
  normalizeFulfillmentKey,
  type TnProcessResultCode,
} from "@/lib/tiendanube/results";

const SKIP_LOCALITY = /no informado|não informado/i;

function clean(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const v = value.trim();
  if (SKIP_LOCALITY.test(v)) return null;
  return v;
}

function namedRef(value: string | TiendanubeNamedRef | null | undefined) {
  if (value == null) return null;
  if (typeof value === "string") return clean(value);
  return clean(value.name ?? undefined);
}

/**
 * FO multi-inventory usa destination.street (+ province/country objetos).
 * Legacy order.shipping_address usa address.
 */
export function foDestinationToShippingAddress(
  dest: TiendanubeFoDestination | null | undefined,
  recipient?: TiendanubeFulfillmentOrder["recipient"],
): TiendanubeShippingAddress | null {
  if (!dest) return null;
  return {
    name: clean(recipient?.name ?? dest.name ?? undefined),
    phone: clean(recipient?.phone ?? dest.phone ?? undefined),
    address: clean(dest.street ?? dest.address ?? undefined),
    number: dest.number ?? null,
    floor: clean(dest.floor ?? undefined),
    locality: clean(dest.locality ?? undefined),
    city: clean(dest.city ?? undefined),
    province: namedRef(dest.province),
    zipcode: clean(dest.zipcode ?? undefined),
    country: namedRef(dest.country),
  };
}

export function formatTiendanubeAddress(
  addr: TiendanubeShippingAddress | null | undefined,
): string | null {
  if (!addr) return null;

  const street = [clean(addr.address), clean(String(addr.number ?? ""))]
    .filter(Boolean)
    .join(" ");

  const parts = [
    street || null,
    clean(addr.floor ?? undefined),
    clean(addr.locality ?? undefined),
    clean(addr.city ?? undefined),
    clean(addr.province ?? undefined),
    clean(addr.zipcode ?? undefined),
    addr.country === "AR" || !addr.country ? "Argentina" : addr.country,
  ].filter(Boolean) as string[];

  if (!parts.length) return null;
  if (!street && !clean(addr.city ?? undefined)) return null;
  return parts.join(", ");
}

export type MappedTiendanubeEnvio = {
  externalId: string;
  externalFulfillmentId: string;
  externalOrderNumber: string | null;
  destinatario: string;
  telefono: string | null;
  direccion: string;
  notasEntrega: string | null;
};

export type MapTiendanubeSkip = {
  skipCode: TnProcessResultCode;
  skipReason: string;
};

export type MapTiendanubeResult = MappedTiendanubeEnvio | MapTiendanubeSkip;

function resolveAddress(
  order: TiendanubeOrder,
  fo?: TiendanubeFulfillmentOrder | null,
): string | null {
  const fromFoDest = formatTiendanubeAddress(
    foDestinationToShippingAddress(fo?.destination, fo?.recipient),
  );
  if (fromFoDest) return fromFoDest;

  const fromFoLegacy = formatTiendanubeAddress(fo?.shipping?.address ?? null);
  if (fromFoLegacy) return fromFoLegacy;

  // Sucursal / pickup: a veces la dirección útil está en pickup_details
  const pickup = fo?.shipping?.pickup_details;
  if (pickup) {
    const pickupFormatted = formatTiendanubeAddress({
      name: pickup.name,
      address: pickup.address,
      city: pickup.city,
      province: namedRef(pickup.province),
      zipcode: pickup.zipcode,
      country: "AR",
    });
    if (pickupFormatted) return pickupFormatted;
  }

  return formatTiendanubeAddress(order.shipping_address);
}

/**
 * Mapea orden (+ FO opcional) a campos de Envio o skip estructurado.
 * No crea envío incompleto si falta dirección.
 */
export function mapTiendanubeOrderToEnvio(
  order: TiendanubeOrder,
  fulfillment?: TiendanubeFulfillmentOrder | null,
): MapTiendanubeResult {
  const externalId = String(order.id);

  if (order.status === "cancelled" || order.cancelled_at) {
    return {
      skipCode: "CANCELLED",
      skipReason: "Pedido cancelado",
    };
  }

  if (order.payment_status && order.payment_status !== "paid") {
    return {
      skipCode: "IGNORED_NOT_PAID",
      skipReason: `Pago: ${order.payment_status}`,
    };
  }

  const shippingSkip = tiendanubeShippingSkip(order);
  if (shippingSkip) {
    return {
      skipCode: shippingSkipToResultCode(shippingSkip),
      skipReason: shippingSkip.reason,
    };
  }

  if (fulfillment) {
    const foStatus = (fulfillment.status ?? "").toUpperCase();
    if (foStatus === "CANCELLED") {
      return {
        skipCode: "CANCELLED",
        skipReason: `Fulfillment cancelado: ${fulfillment.id}`,
      };
    }
  }

  const direccion = resolveAddress(order, fulfillment);
  if (!direccion) {
    return {
      skipCode: "REQUIRES_ADDRESS_CORRECTION",
      skipReason: "Sin dirección de envío usable",
    };
  }

  const foAddr = foDestinationToShippingAddress(
    fulfillment?.destination,
    fulfillment?.recipient,
  );

  const destinatario =
    clean(foAddr?.name ?? undefined) ||
    clean(fulfillment?.recipient?.name ?? undefined) ||
    clean(fulfillment?.shipping?.address?.name ?? undefined) ||
    clean(order.shipping_address?.name ?? undefined) ||
    clean(order.contact_name ?? undefined) ||
    "Cliente Tiendanube";

  const telefono =
    clean(foAddr?.phone ?? undefined) ||
    clean(fulfillment?.recipient?.phone ?? undefined) ||
    clean(fulfillment?.shipping?.address?.phone ?? undefined) ||
    clean(order.shipping_address?.phone ?? undefined) ||
    clean(order.contact_phone ?? undefined) ||
    null;

  const productos =
    order.products
      ?.slice(0, 5)
      .map((p) => `${p.quantity ?? 1}× ${p.name ?? "Producto"}`)
      .join(" · ") ?? "";

  const foLabel = fulfillment?.id ? `FO ${fulfillment.id}` : null;
  const shippingLabel =
    fulfillment?.shipping?.option?.name ||
    fulfillment?.shipping?.option_name ||
    order.shipping_option ||
    null;
  const shippingType = fulfillment?.shipping?.type
    ? `Tipo: ${fulfillment.shipping.type}`
    : null;

  const notasParts = [
    `Tiendanube #${order.number ?? order.id}`,
    foLabel,
    shippingLabel ? `Envío: ${shippingLabel}` : null,
    shippingType,
    productos,
    order.note ? `Nota cliente: ${order.note}` : null,
    order.owner_note ? `Nota tienda: ${order.owner_note}` : null,
  ].filter(Boolean);

  return {
    externalId,
    externalFulfillmentId: normalizeFulfillmentKey(fulfillment?.id),
    externalOrderNumber:
      order.number != null ? String(order.number) : null,
    destinatario,
    telefono,
    direccion,
    notasEntrega: notasParts.join(" · ") || null,
  };
}

export function tiendanubeStoreLabel(store: {
  name?: { es?: string; pt?: string; en?: string } | string;
  original_domain?: string;
}) {
  if (typeof store.name === "string") return store.name;
  if (store.name?.es) return store.name.es;
  if (store.name?.pt) return store.name.pt;
  return store.original_domain ?? "Tienda";
}

/** Compat: tests viejos miran skipReason */
export function isMapSkip(
  r: MapTiendanubeResult,
): r is MapTiendanubeSkip {
  return "skipCode" in r;
}
