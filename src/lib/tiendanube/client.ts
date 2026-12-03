import {
  getTiendanubeConfig,
  tiendanubeApiBase,
} from "@/lib/tiendanube/config";

export class TiendanubeTemporaryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TiendanubeTemporaryError";
  }
}

export function isTiendanubeTemporaryError(err: unknown): boolean {
  if (err instanceof TiendanubeTemporaryError) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|500|502|503|504)\b/.test(msg);
}

export type TiendanubeShippingAddress = {
  name?: string | null;
  address?: string | null;
  number?: string | number | null;
  floor?: string | null;
  locality?: string | null;
  city?: string | null;
  province?: string | null;
  zipcode?: string | null;
  country?: string | null;
  phone?: string | null;
};

export type TiendanubeOrder = {
  id: number;
  number?: number;
  store_id?: number | string;
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  note?: string | null;
  owner_note?: string | null;
  status?: string | null;
  payment_status?: string | null;
  shipping_status?: string | null;
  cancelled_at?: string | null;
  shipping_pickup_type?: string | null;
  shipping?: string | null;
  shipping_option?: string | null;
  shipping_carrier_name?: string | null;
  /** Código estructurado si la API lo expone */
  shipping_carrier_code?: string | null;
  shipping_address?: TiendanubeShippingAddress | null;
  products?: { name?: string; quantity?: number }[];
};

export type TiendanubeStore = {
  id?: number;
  name?: { es?: string; pt?: string; en?: string } | string;
  original_domain?: string;
  main_language?: string;
};

export type TiendanubeTokenResponse = {
  access_token: string;
  token_type: string;
  scope: string;
  user_id: string | number;
};

export type TiendanubeNamedRef = {
  code?: string | null;
  name?: string | null;
};

/** Destination FO (multi-inventory). street ≠ legacy address. */
export type TiendanubeFoDestination = {
  street?: string | null;
  address?: string | null;
  number?: string | number | null;
  floor?: string | null;
  locality?: string | null;
  city?: string | null;
  zipcode?: string | null;
  reference?: string | null;
  between_streets?: string | null;
  province?: string | TiendanubeNamedRef | null;
  country?: string | TiendanubeNamedRef | null;
  name?: string | null;
  phone?: string | null;
};

export type TiendanubeFulfillmentOrder = {
  id: string;
  status?: string;
  recipient?: {
    name?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
  destination?: TiendanubeFoDestination | null;
  shipping?: {
    type?: string | null;
    carrier_name?: string | null;
    option?: { name?: string | null; code?: string | null } | null;
    option_name?: string | null;
    address?: TiendanubeShippingAddress | null;
    pickup_details?: {
      name?: string | null;
      address?: string | null;
      city?: string | null;
      zipcode?: string | null;
      province?: string | TiendanubeNamedRef | null;
    } | null;
  } | null;
  /** Algunas respuestas viejas usan destination suelto tipado como address */
};

export type TiendanubeSyncResult =
  | { ok: true; method: "fulfillment" | "legacy" }
  | { ok: false; skipped?: boolean; reason?: string; error?: string };

async function tnFetch<T>(
  storeId: string,
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const { userAgent } = getTiendanubeConfig();
  const url = `${tiendanubeApiBase(storeId)}${path}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "User-Agent": userAgent,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const msg = `Tiendanube ${path}: HTTP ${res.status} ${body.slice(0, 200)}`;
    if ([429, 500, 502, 503, 504].includes(res.status)) {
      throw new TiendanubeTemporaryError(msg);
    }
    throw new Error(msg);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function exchangeTiendanubeCode(
  code: string,
): Promise<TiendanubeTokenResponse> {
  const { appId, appSecret } = getTiendanubeConfig();
  if (!appId || !appSecret) {
    throw new Error("Credenciales Tiendanube incompletas");
  }

  const res = await fetch("https://www.tiendanube.com/apps/authorize/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: appId,
      client_secret: appSecret,
      grant_type: "authorization_code",
      code,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`OAuth Tiendanube: ${res.status} ${body.slice(0, 200)}`);
  }

  return res.json() as Promise<TiendanubeTokenResponse>;
}

export async function fetchTiendanubeStore(
  storeId: string,
  accessToken: string,
): Promise<TiendanubeStore> {
  return tnFetch<TiendanubeStore>(storeId, accessToken, "/store");
}

export async function fetchTiendanubeOrder(
  storeId: string,
  accessToken: string,
  orderId: string | number,
): Promise<TiendanubeOrder> {
  return tnFetch<TiendanubeOrder>(storeId, accessToken, `/orders/${orderId}`);
}

export async function fetchTiendanubeOrders(
  storeId: string,
  accessToken: string,
  params?: { since?: string; status?: string },
): Promise<TiendanubeOrder[]> {
  const q = new URLSearchParams();
  if (params?.since) q.set("created_at_min", params.since);
  if (params?.status) q.set("status", params.status);
  q.set("per_page", "50");
  const suffix = q.toString() ? `?${q}` : "";
  return tnFetch<TiendanubeOrder[]>(
    storeId,
    accessToken,
    `/orders${suffix}`,
  );
}

export async function fetchTiendanubeWebhooks(
  storeId: string,
  accessToken: string,
) {
  return tnFetch<{ id: number; event: string; url: string }[]>(
    storeId,
    accessToken,
    "/webhooks",
  ).catch(() => [] as { id: number; event: string; url: string }[]);
}

export async function registerTiendanubeWebhooks(
  storeId: string,
  accessToken: string,
  webhookUrl: string,
) {
  const { TIENDANUBE_WEBHOOK_EVENTS } = await import("@/lib/tiendanube/config");
  const existing = await fetchTiendanubeWebhooks(storeId, accessToken);

  for (const event of TIENDANUBE_WEBHOOK_EVENTS) {
    const already = existing.some(
      (w) => w.event === event && w.url === webhookUrl,
    );
    if (already) continue;

    await tnFetch(storeId, accessToken, "/webhooks", {
      method: "POST",
      body: JSON.stringify({ event, url: webhookUrl }),
    });
  }

  return { registered: TIENDANUBE_WEBHOOK_EVENTS.length, webhookUrl };
}

export async function testTiendanubeConnection(
  storeId: string,
  accessToken: string,
) {
  await fetchTiendanubeStore(storeId, accessToken);
}

export async function fetchTiendanubeFulfillmentOrders(
  storeId: string,
  accessToken: string,
  orderId: string | number,
): Promise<TiendanubeFulfillmentOrder[]> {
  try {
    return await tnFetch<TiendanubeFulfillmentOrder[]>(
      storeId,
      accessToken,
      `/orders/${orderId}/fulfillment-orders`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // 404/501 = tienda sin FO → fallback legacy
    if (/\b404\b|\b501\b|\b400\b/.test(msg)) return [];
    throw err;
  }
}

async function patchTiendanubeFulfillmentOrder(
  storeId: string,
  accessToken: string,
  orderId: string | number,
  fulfillmentOrderId: string,
  body: Record<string, unknown>,
) {
  return tnFetch<TiendanubeFulfillmentOrder>(
    storeId,
    accessToken,
    `/orders/${orderId}/fulfillment-orders/${fulfillmentOrderId}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

async function postTiendanubeTrackingEvent(
  storeId: string,
  accessToken: string,
  orderId: string | number,
  fulfillmentOrderId: string,
  body: Record<string, unknown>,
) {
  return tnFetch(
    storeId,
    accessToken,
    `/orders/${orderId}/fulfillment-orders/${fulfillmentOrderId}/tracking-events`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

async function ensureFulfillmentDispatched(
  storeId: string,
  accessToken: string,
  orderId: string | number,
  fo: TiendanubeFulfillmentOrder,
) {
  const status = (fo.status ?? "").toUpperCase();
  if (status === "DELIVERED" || status === "DISPATCHED") return;

  if (status === "UNPACKED" || !status) {
    await patchTiendanubeFulfillmentOrder(
      storeId,
      accessToken,
      orderId,
      fo.id,
      { status: "PACKED" },
    ).catch(() => undefined);
  }

  await patchTiendanubeFulfillmentOrder(
    storeId,
    accessToken,
    orderId,
    fo.id,
    { status: "DISPATCHED" },
  );
}

export async function markTiendanubeOrderDelivered(input: {
  storeId: string;
  accessToken: string;
  orderId: string | number;
  trackingUrl: string;
  trackingCode: string;
  address?: string;
  /** Si se indica, solo sync ese FO */
  fulfillmentId?: string | null;
  /** dispatched | in_transit | delivered */
  trackingStatus?: "dispatched" | "in_transit" | "delivered";
  happenedAt?: Date;
}): Promise<TiendanubeSyncResult> {
  const now = (input.happenedAt ?? new Date()).toISOString();
  const trackingStatus = input.trackingStatus ?? "delivered";
  const fulfillmentOrders = await fetchTiendanubeFulfillmentOrders(
    input.storeId,
    input.accessToken,
    input.orderId,
  );

  const targets = input.fulfillmentId
    ? fulfillmentOrders.filter((fo) => fo.id === input.fulfillmentId)
    : fulfillmentOrders;

  if (targets.length > 0) {
    let updated = false;
    for (const fo of targets) {
      if (
        trackingStatus === "delivered" &&
        (fo.status ?? "").toUpperCase() === "DELIVERED"
      ) {
        continue;
      }

      await ensureFulfillmentDispatched(
        input.storeId,
        input.accessToken,
        input.orderId,
        fo,
      );

      await patchTiendanubeFulfillmentOrder(
        input.storeId,
        input.accessToken,
        input.orderId,
        fo.id,
        {
          tracking_info: {
            url: input.trackingUrl,
            code: input.trackingCode,
            notify_customer: true,
          },
        },
      ).catch(() => undefined);

      await postTiendanubeTrackingEvent(
        input.storeId,
        input.accessToken,
        input.orderId,
        fo.id,
        {
          status: trackingStatus,
          description:
            trackingStatus === "delivered"
              ? "Entregado vía tukit"
              : trackingStatus === "in_transit"
                ? "En camino vía tukit"
                : "Despachado vía tukit",
          address: input.address ?? "Argentina",
          happened_at: now,
        },
      );

      if (trackingStatus === "delivered") {
        await patchTiendanubeFulfillmentOrder(
          input.storeId,
          input.accessToken,
          input.orderId,
          fo.id,
          { status: "DELIVERED" },
        ).catch(() => undefined);
      }

      updated = true;
    }

    if (updated) return { ok: true, method: "fulfillment" };
    if (input.fulfillmentId) {
      return { ok: true, method: "fulfillment" }; // already delivered
    }
  }

  if (trackingStatus !== "delivered") {
    return {
      ok: false,
      skipped: true,
      reason: "Sin FO para estado intermedio; solo delivered usa legacy",
    };
  }

  try {
    await tnFetch(input.storeId, input.accessToken, `/orders/${input.orderId}/fulfill`, {
      method: "POST",
      body: JSON.stringify({
        shipping_status: "delivered",
        shipping_tracking_url: input.trackingUrl,
        shipping_tracking_number: input.trackingCode,
        notify_customer: true,
      }),
    });
    return { ok: true, method: "legacy" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sync TN falló";
    return { ok: false, error: msg };
  }
}
