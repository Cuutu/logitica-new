import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import { tiendanubeWebhookUrl } from "@/lib/tiendanube/config";
import {
  fetchTiendanubeStore,
  registerTiendanubeWebhooks,
} from "@/lib/tiendanube/client";
import { tiendanubeStoreLabel } from "@/lib/tiendanube/mapper";
import { syncTiendanubeRecentOrders } from "@/lib/tiendanube/ingest";

export async function finishTiendanubeConnection(input: {
  clienteId: string;
  storeId: string;
  accessToken: string;
  source: "oauth" | "manual";
}) {
  const store = await fetchTiendanubeStore(input.storeId, input.accessToken);
  const storeName = tiendanubeStoreLabel(store);

  const integracion = await prisma.integracion.upsert({
    where: {
      plataforma_storeId: {
        plataforma: "TIENDANUBE",
        storeId: input.storeId,
      },
    },
    create: {
      clienteId: input.clienteId,
      plataforma: "TIENDANUBE",
      storeId: input.storeId,
      storeName,
      accessToken: encryptSecret(input.accessToken),
      activa: true,
    },
    update: {
      clienteId: input.clienteId,
      storeName,
      accessToken: encryptSecret(input.accessToken),
      activa: true,
      uninstalledAt: null,
      suspendedAt: null,
    },
  });

  await registerTiendanubeWebhooks(
    input.storeId,
    input.accessToken,
    tiendanubeWebhookUrl(integracion.id),
  );

  await logIntegracion({
    integracionId: integracion.id,
    mensaje:
      input.source === "oauth"
        ? "Tienda conectada vía OAuth"
        : "Conexión manual configurada",
    detalle: storeName,
  });

  try {
    await syncTiendanubeRecentOrders(integracion.id);
  } catch {
    // sync inicial opcional
  }

  return { integracion, storeName };
}
