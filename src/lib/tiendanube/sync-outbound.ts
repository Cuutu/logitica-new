import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/integraciones/crypto";
import { logIntegracion } from "@/lib/integraciones/log";
import { appBaseUrl } from "@/lib/tiendanube/config";
import {
  markTiendanubeOrderDelivered,
  type TiendanubeSyncResult,
} from "@/lib/tiendanube/client";

export async function syncTiendanubeEntrega(
  envioId: string,
): Promise<TiendanubeSyncResult> {
  const envio = await prisma.envio.findUnique({
    where: { id: envioId },
    include: { integracion: true },
  });

  if (
    !envio ||
    envio.origen !== "TIENDANUBE" ||
    !envio.externalId ||
    !envio.integracion?.activa
  ) {
    return { ok: false, skipped: true, reason: "No aplica sync TN" };
  }

  const accessToken = decryptSecret(envio.integracion.accessToken);
  const trackingUrl = `${appBaseUrl()}/seguimiento/${envio.codigo}`;

  try {
    const result = await markTiendanubeOrderDelivered({
      storeId: envio.integracion.storeId,
      accessToken,
      orderId: envio.externalId,
      trackingUrl,
      trackingCode: envio.codigo,
      address: envio.direccion,
    });

    await logIntegracion({
      integracionId: envio.integracion.id,
      mensaje: result.ok
        ? `Pedido #${envio.externalId} marcado entregado en TN (${result.method})`
        : `Sync TN falló pedido #${envio.externalId}`,
      detalle: result.ok ? trackingUrl : result.error,
      nivel: result.ok ? "INFO" : "ERROR",
    });

    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await logIntegracion({
      integracionId: envio.integracion.id,
      nivel: "ERROR",
      mensaje: `Error sync entrega TN #${envio.externalId}`,
      detalle: msg,
    });
    return { ok: false, error: msg };
  }
}

/** No bloquea respuesta chofer */
export function syncTiendanubeEntregaAsync(envioId: string) {
  void syncTiendanubeEntrega(envioId);
}
