import type { TiendanubeOrder } from "@/lib/tiendanube/client";

const PICKUP_OPTION = /retiro\s*(en\s*)?(tienda|local)|pick\s*up|take\s*away/i;

const DEFAULT_SKIP_CARRIERS = [
  "correo argentino",
  "andreani",
  "oca",
  "enviopack",
  "moova",
  "urbano",
  "mercado env",
];

function skipCarrierPatterns() {
  const raw = process.env.TIENDANUBE_SKIP_CARRIERS?.trim();
  if (raw === "") return [];
  if (raw) {
    return raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  }
  return DEFAULT_SKIP_CARRIERS;
}

/** null = importar; string = motivo skip */
export function tiendanubeShippingSkipReason(
  order: TiendanubeOrder,
): string | null {
  if (process.env.TIENDANUBE_IMPORT_ALL_SHIPPING === "true") {
    return null;
  }

  const pickupType = order.shipping_pickup_type?.trim().toLowerCase();
  if (pickupType === "pickup") {
    return "Retiro en tienda";
  }

  const option = order.shipping_option?.trim() ?? "";
  if (option && PICKUP_OPTION.test(option)) {
    return "Retiro en tienda";
  }

  const haystack = [
    order.shipping_carrier_name,
    order.shipping,
    order.shipping_option,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const pat of skipCarrierPatterns()) {
    if (haystack.includes(pat)) {
      return `Carrier externo: ${order.shipping_option ?? pat}`;
    }
  }

  return null;
}
