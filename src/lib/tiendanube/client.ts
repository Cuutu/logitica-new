import {
  getTiendanubeConfig,
  tiendanubeApiBase,
} from "@/lib/tiendanube/config";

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

export type TiendanubeFulfillmentOrder = {
  id: string;
  status?: string;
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
    throw new Error(`Tiendanube ${path}: HTTP ${res.status} ${body.slice(0, 200)}`);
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
  return tnFetch<TiendanubeFulfillmentOrder[]>(
    storeId,
    accessToken,
    `/orders/${orderId}/fulfillment-orders`,
  ).catch(() => []);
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
}): Promise<TiendanubeSyncResult> {
  const now = new Date().toISOString();
  const fulfillmentOrders = await fetchTiendanubeFulfillmentOrders(
    input.storeId,
    input.accessToken,
    input.orderId,
  );

  if (fulfillmentOrders.length > 0) {
    let updated = false;
    for (const fo of fulfillmentOrders) {
      if ((fo.status ?? "").toUpperCase() === "DELIVERED") continue;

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
          status: "delivered",
          description: "Entregado vía Reparto",
          address: input.address ?? "Argentina",
          happened_at: now,
        },
      );
      updated = true;
    }

    if (updated) return { ok: true, method: "fulfillment" };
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
