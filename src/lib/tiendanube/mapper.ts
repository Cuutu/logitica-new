import type { TiendanubeOrder, TiendanubeShippingAddress } from "@/lib/tiendanube/client";
import { tiendanubeShippingSkipReason } from "@/lib/tiendanube/shipping-filter";

const SKIP_LOCALITY = /no informado|não informado/i;

function clean(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const v = value.trim();
  if (SKIP_LOCALITY.test(v)) return null;
  return v;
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
  destinatario: string;
  telefono: string | null;
  direccion: string;
  notasEntrega: string | null;
};

export type MapTiendanubeResult =
  | MappedTiendanubeEnvio
  | { skipReason: string };

export function mapTiendanubeOrderToEnvio(
  order: TiendanubeOrder,
): MapTiendanubeResult {
  const externalId = String(order.id);

  if (order.status === "cancelled" || order.cancelled_at) {
    return { skipReason: "Pedido cancelado" };
  }

  if (order.payment_status && order.payment_status !== "paid") {
    return { skipReason: `Pago: ${order.payment_status}` };
  }

  const shippingSkip = tiendanubeShippingSkipReason(order);
  if (shippingSkip) {
    return { skipReason: shippingSkip };
  }

  const direccion = formatTiendanubeAddress(order.shipping_address);
  if (!direccion) {
    return { skipReason: "Sin dirección de envío" };
  }

  const destinatario =
    clean(order.shipping_address?.name ?? undefined) ||
    clean(order.contact_name ?? undefined) ||
    "Cliente Tiendanube";

  const telefono =
    clean(order.shipping_address?.phone ?? undefined) ||
    clean(order.contact_phone ?? undefined) ||
    null;

  const productos =
    order.products
      ?.slice(0, 5)
      .map((p) => `${p.quantity ?? 1}× ${p.name ?? "Producto"}`)
      .join(" · ") ?? "";

  const notasParts = [
    `Tiendanube #${order.number ?? order.id}`,
    order.shipping_option ? `Envío: ${order.shipping_option}` : null,
    productos,
    order.note ? `Nota cliente: ${order.note}` : null,
    order.owner_note ? `Nota tienda: ${order.owner_note}` : null,
  ].filter(Boolean);

  return {
    externalId,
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
