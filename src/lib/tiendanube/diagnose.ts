import { decryptSecret } from "@/lib/integraciones/crypto";
import { prisma } from "@/lib/prisma";
import {
  fetchTiendanubeOrders,
  fetchTiendanubeStore,
  fetchTiendanubeWebhooks,
  testTiendanubeConnection,
} from "@/lib/tiendanube/client";
import { tiendanubeWebhookUrl, TIENDANUBE_WEBHOOK_EVENTS } from "@/lib/tiendanube/config";
import { mapTiendanubeOrderToEnvio } from "@/lib/tiendanube/mapper";

export type TiendanubeDiagnoseResult = {
  ok: boolean;
  storeName: string;
  storeId: string;
  webhookUrl: string;
  webhooksRegistered: string[];
  webhooksMissing: string[];
  recentOrders: number;
  importableOrders: number;
  skippedSamples: string[];
  errors: string[];
};

export async function diagnoseTiendanubeIntegracion(
  integracionId: string,
): Promise<TiendanubeDiagnoseResult> {
  const integracion = await prisma.integracion.findUnique({
    where: { id: integracionId },
  });

  const errors: string[] = [];
  if (!integracion || integracion.plataforma !== "TIENDANUBE") {
    return {
      ok: false,
      storeName: "",
      storeId: "",
      webhookUrl: "",
      webhooksRegistered: [],
      webhooksMissing: [...TIENDANUBE_WEBHOOK_EVENTS],
      recentOrders: 0,
      importableOrders: 0,
      skippedSamples: [],
      errors: ["Integración Tiendanube no encontrada"],
    };
  }

  const webhookUrl = tiendanubeWebhookUrl(integracion.id);
  const accessToken = decryptSecret(integracion.accessToken);

  let storeName = integracion.storeName ?? integracion.storeId;
  try {
    await testTiendanubeConnection(integracion.storeId, accessToken);
    const store = await fetchTiendanubeStore(integracion.storeId, accessToken);
    storeName =
      typeof store.name === "string"
        ? store.name
        : (store.name?.es ?? store.name?.pt ?? storeName);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "Conexión API falló");
  }

  const webhooks = await fetchTiendanubeWebhooks(
    integracion.storeId,
    accessToken,
  );
  const ours = webhooks.filter((w) => w.url === webhookUrl);
  const webhooksRegistered = ours.map((w) => w.event);
  const webhooksMissing = TIENDANUBE_WEBHOOK_EVENTS.filter(
    (e) => !webhooksRegistered.includes(e),
  );

  const since = new Date();
  since.setDate(since.getDate() - 7);

  let recentOrders = 0;
  let importableOrders = 0;
  const skippedSamples: string[] = [];

  try {
    const orders = await fetchTiendanubeOrders(
      integracion.storeId,
      accessToken,
      { since: since.toISOString() },
    );
    recentOrders = orders.length;

    for (const order of orders) {
      const mapped = mapTiendanubeOrderToEnvio(order);
      if ("skipCode" in mapped || "skipReason" in mapped) {
        if (skippedSamples.length < 5) {
          const reason =
            "skipReason" in mapped
              ? mapped.skipReason
              : "skip";
          skippedSamples.push(`#${order.number ?? order.id}: ${reason}`);
        }
      } else {
        importableOrders += 1;
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "No se pudieron leer pedidos");
  }

  const ok =
    errors.length === 0 &&
    webhooksMissing.length === 0 &&
    integracion.activa;

  return {
    ok,
    storeName,
    storeId: integracion.storeId,
    webhookUrl,
    webhooksRegistered,
    webhooksMissing,
    recentOrders,
    importableOrders,
    skippedSamples,
    errors,
  };
}
