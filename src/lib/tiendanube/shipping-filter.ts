import type { TiendanubeOrder } from "@/lib/tiendanube/client";
import { isTnImportAllShipping } from "@/lib/tiendanube/constants";
import type { TnProcessResultCode } from "@/lib/tiendanube/results";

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

/** Códigos carrier conocidos Tiendanube / aliases → skip. */
const STRUCTURED_EXTERNAL_CARRIERS = new Set([
  "correoargentino",
  "correo_argentino",
  "andreani",
  "oca",
  "enviopack",
  "moova",
  "urbano",
  "mercadoenvios",
  "mercado_envios",
]);

function skipCarrierPatterns() {
  const raw = process.env.TIENDANUBE_SKIP_CARRIERS?.trim();
  if (raw === "") return [];
  if (raw) {
    return raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  }
  return DEFAULT_SKIP_CARRIERS;
}

export type ShippingSkip =
  | { code: "IGNORED_PICKUP"; reason: string }
  | { code: "IGNORED_EXTERNAL_CARRIER"; reason: string };

/**
 * null = importar; objeto = skip con código estructurado.
 * Default: importar todo (`isTnImportAllShipping()`).
 * Con TIENDANUBE_IMPORT_ALL_SHIPPING=false aplica pickup + carriers externos.
 */
export function tiendanubeShippingSkip(
  order: TiendanubeOrder,
): ShippingSkip | null {
  if (isTnImportAllShipping()) {
    return null;
  }

  const pickupType = order.shipping_pickup_type?.trim().toLowerCase();
  if (pickupType === "pickup") {
    return { code: "IGNORED_PICKUP", reason: "Retiro en tienda (pickup)" };
  }

  const option = order.shipping_option?.trim() ?? "";
  if (option && PICKUP_OPTION.test(option)) {
    return { code: "IGNORED_PICKUP", reason: `Retiro en tienda: ${option}` };
  }

  const carrierCode = (
    order.shipping_carrier_code ||
    order.shipping_carrier_name ||
    ""
  )
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_");

  if (carrierCode && STRUCTURED_EXTERNAL_CARRIERS.has(carrierCode.replace(/_/g, ""))) {
    return {
      code: "IGNORED_EXTERNAL_CARRIER",
      reason: `Carrier externo: ${order.shipping_carrier_name ?? carrierCode}`,
    };
  }
  if (carrierCode && STRUCTURED_EXTERNAL_CARRIERS.has(carrierCode)) {
    return {
      code: "IGNORED_EXTERNAL_CARRIER",
      reason: `Carrier externo: ${order.shipping_carrier_name ?? carrierCode}`,
    };
  }

  const haystack = [
    order.shipping_carrier_name,
    order.shipping_carrier_code,
    order.shipping,
    order.shipping_option,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const pat of skipCarrierPatterns()) {
    if (haystack.includes(pat)) {
      return {
        code: "IGNORED_EXTERNAL_CARRIER",
        reason: `Carrier externo: ${order.shipping_option ?? order.shipping_carrier_name ?? pat}`,
      };
    }
  }

  return null;
}

/** Compat tests / diagnose */
export function tiendanubeShippingSkipReason(
  order: TiendanubeOrder,
): string | null {
  return tiendanubeShippingSkip(order)?.reason ?? null;
}

export function shippingSkipToResultCode(
  skip: ShippingSkip,
): TnProcessResultCode {
  return skip.code;
}
