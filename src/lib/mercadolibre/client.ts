import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/integraciones/crypto";
import {
  getMercadolibreConfig,
  MERCADOLIBRE_API,
  mercadolibreCallbackUrl,
} from "@/lib/mercadolibre/config";

export type MercadolibreTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  user_id: number;
  refresh_token?: string;
};

export type MercadolibreUser = {
  id: number;
  nickname: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

export type MercadolibreOrder = {
  id: number;
  status: string;
  date_created?: string;
  cancel_detail?: { code?: string } | null;
  buyer?: {
    nickname?: string;
    first_name?: string;
    last_name?: string;
    phone?: { area_code?: string; number?: string; extension?: string };
  };
  shipping?: { id: number | null };
  order_items?: { item?: { title?: string }; quantity?: number }[];
  comments?: string | null;
};

export type MercadolibreShipmentAddress = {
  receiver_name?: string;
  receiver_phone?: string;
  address_line?: string;
  street_name?: string;
  street_number?: string;
  comment?: string;
  zip_code?: string;
  city?: { name?: string };
  state?: { name?: string };
  country?: { name?: string; id?: string };
  latitude?: number;
  longitude?: number;
  geolocation_type?: string;
};

export type MercadolibreShipment = {
  id: number;
  order_id?: number;
  status: string;
  substatus?: string;
  logistic_type: string;
  mode?: string;
  receiver_address?: MercadolibreShipmentAddress;
  shipping_option?: { name?: string };
  date_created?: string;
};

export type MercadolibreNotification = {
  resource: string;
  user_id: number;
  topic: string;
  application_id?: number;
  attempts?: number;
  sent?: string;
  received?: string;
};

async function meliFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const url = path.startsWith("http") ? path : `${MERCADOLIBRE_API}${path}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Mercado Libre ${path}: HTTP ${res.status} ${body.slice(0, 200)}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function exchangeMercadolibreCode(
  code: string,
): Promise<MercadolibreTokenResponse> {
  const { appId, appSecret } = getMercadolibreConfig();
  if (!appId || !appSecret) {
    throw new Error("Credenciales Mercado Libre incompletas");
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: appId,
    client_secret: appSecret,
    code,
    redirect_uri: mercadolibreCallbackUrl(),
  });

  const res = await fetch(`${MERCADOLIBRE_API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OAuth Mercado Libre: ${res.status} ${text.slice(0, 200)}`);
  }

  return res.json() as Promise<MercadolibreTokenResponse>;
}

export async function refreshMercadolibreToken(
  refreshToken: string,
): Promise<MercadolibreTokenResponse> {
  const { appId, appSecret } = getMercadolibreConfig();
  if (!appId || !appSecret) {
    throw new Error("Credenciales Mercado Libre incompletas");
  }

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: appId,
    client_secret: appSecret,
    refresh_token: refreshToken,
  });

  const res = await fetch(`${MERCADOLIBRE_API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Refresh ML: ${res.status} ${text.slice(0, 200)}`);
  }

  return res.json() as Promise<MercadolibreTokenResponse>;
}

function tokenExpiresAt(expiresIn: number) {
  return new Date(Date.now() + expiresIn * 1000 - 60_000);
}

export async function persistMercadolibreTokens(
  integracionId: string,
  token: MercadolibreTokenResponse,
) {
  await prisma.integracion.update({
    where: { id: integracionId },
    data: {
      accessToken: encryptSecret(token.access_token),
      refreshToken: token.refresh_token
        ? encryptSecret(token.refresh_token)
        : undefined,
      tokenExpiresAt: tokenExpiresAt(token.expires_in),
    },
  });
}

export async function getMercadolibreAccessToken(integracionId: string) {
  const row = await prisma.integracion.findUnique({
    where: { id: integracionId },
  });
  if (!row || !row.activa || row.plataforma !== "MERCADOLIBRE") {
    return null;
  }

  let accessToken = decryptSecret(row.accessToken);
  const needsRefresh =
    row.tokenExpiresAt && row.tokenExpiresAt.getTime() <= Date.now();

  if (needsRefresh && row.refreshToken) {
    const refreshed = await refreshMercadolibreToken(
      decryptSecret(row.refreshToken),
    );
    await persistMercadolibreTokens(integracionId, refreshed);
    accessToken = refreshed.access_token;
  }

  return { integracion: row, accessToken };
}

export async function fetchMercadolibreUser(
  userId: string,
  accessToken: string,
): Promise<MercadolibreUser> {
  return meliFetch<MercadolibreUser>(accessToken, `/users/${userId}`);
}

export async function fetchMercadolibreOrder(
  accessToken: string,
  orderId: string | number,
): Promise<MercadolibreOrder> {
  return meliFetch<MercadolibreOrder>(accessToken, `/orders/${orderId}`);
}

export async function fetchMercadolibreShipment(
  accessToken: string,
  shipmentId: string | number,
): Promise<MercadolibreShipment> {
  return meliFetch<MercadolibreShipment>(accessToken, `/shipments/${shipmentId}`);
}

export async function fetchMercadolibreNotificationResource<T>(
  accessToken: string,
  resource: string,
): Promise<T> {
  const path = resource.startsWith("http")
    ? resource
    : `${MERCADOLIBRE_API}${resource.startsWith("/") ? resource : `/${resource}`}`;
  return meliFetch<T>(accessToken, path);
}

export async function searchMercadolibreOrderIds(
  sellerId: string,
  accessToken: string,
  params?: { from?: string },
): Promise<number[]> {
  const q = new URLSearchParams({
    seller: sellerId,
    "order.status": "paid",
    sort: "date_desc",
  });
  if (params?.from) q.set("order.date_created.from", params.from);

  const data = await meliFetch<{ results?: MercadolibreOrder[] }>(
    accessToken,
    `/orders/search?${q}`,
  );

  return (data.results ?? []).map((o) => o.id);
}

export async function searchMercadolibreOrderByShipment(
  sellerId: string,
  accessToken: string,
  shipmentId: string | number,
): Promise<MercadolibreOrder | null> {
  const q = new URLSearchParams({
    seller: sellerId,
    "shipment.id": String(shipmentId),
  });

  const data = await meliFetch<{ results?: MercadolibreOrder[] }>(
    accessToken,
    `/orders/search?${q}`,
  );

  const first = data.results?.[0];
  if (!first) return null;
  return fetchMercadolibreOrder(accessToken, first.id);
}

export async function testMercadolibreConnection(
  userId: string,
  accessToken: string,
) {
  await fetchMercadolibreUser(userId, accessToken);
}
