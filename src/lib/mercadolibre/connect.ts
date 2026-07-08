import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import {
  fetchMercadolibreUser,
  type MercadolibreTokenResponse,
} from "@/lib/mercadolibre/client";
import { mercadolibreStoreLabel } from "@/lib/mercadolibre/mapper";
import { syncMercadolibreRecentOrders } from "@/lib/mercadolibre/ingest";

export async function finishMercadolibreConnection(input: {
  clienteId: string;
  userId: string;
  token: MercadolibreTokenResponse;
  source: "oauth";
}) {
  const user = await fetchMercadolibreUser(
    input.userId,
    input.token.access_token,
  );
  const storeName = mercadolibreStoreLabel(user);

  const integracion = await prisma.integracion.upsert({
    where: {
      plataforma_storeId: {
        plataforma: "MERCADOLIBRE",
        storeId: input.userId,
      },
    },
    create: {
      clienteId: input.clienteId,
      plataforma: "MERCADOLIBRE",
      storeId: input.userId,
      storeName,
      accessToken: encryptSecret(input.token.access_token),
      refreshToken: input.token.refresh_token
        ? encryptSecret(input.token.refresh_token)
        : null,
      tokenExpiresAt: new Date(
        Date.now() + input.token.expires_in * 1000 - 60_000,
      ),
      activa: true,
    },
    update: {
      clienteId: input.clienteId,
      storeName,
      accessToken: encryptSecret(input.token.access_token),
      refreshToken: input.token.refresh_token
        ? encryptSecret(input.token.refresh_token)
        : null,
      tokenExpiresAt: new Date(
        Date.now() + input.token.expires_in * 1000 - 60_000,
      ),
      activa: true,
    },
  });

  await logIntegracion({
    integracionId: integracion.id,
    mensaje:
      input.source === "oauth"
        ? "Cuenta ML conectada vía OAuth"
        : "Conexión ML configurada",
    detalle: storeName,
  });

  try {
    await syncMercadolibreRecentOrders(integracion.id);
  } catch {
    // sync inicial opcional
  }

  return { integracion, storeName };
}
