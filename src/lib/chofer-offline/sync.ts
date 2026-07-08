import { salirARuta, marcarEvento, uploadFotoEntrega, uploadFirmaEntrega } from "@/app/chofer/actions";
import {
  addGpsPing,
  addOfflineBlob,
  addPendingDelivery,
  addPendingRouteStart,
  getOfflineBlob,
  getOfflineCounts,
  isDeliveryQueued,
  isRouteStartQueued,
  listGpsPings,
  listPendingDeliveries,
  listPendingRouteStarts,
  removeGpsPing,
  removeOfflineBlob,
  removePendingDelivery,
  removePendingRouteStart,
} from "@/lib/chofer-offline/db";
import type { PendingDelivery, PendingGpsPing } from "@/lib/chofer-offline/types";
import { dispatchLocalEstado } from "@/lib/chofer-offline/route-cache";
import {
  arrayBufferToFile,
  base64ToFile,
  isBrowserOnline,
  isEffectivelyOnline,
  newOfflineId,
} from "@/lib/chofer-offline/utils";

export { getOfflineCounts, isDeliveryQueued, isRouteStartQueued };

export async function queueGpsPing(input: Omit<PendingGpsPing, "id">) {
  await addGpsPing({ ...input, id: newOfflineId() });
}

export async function queueSalirARutaOffline() {
  const existing = await isRouteStartQueued();
  if (existing) return { error: "Salida a ruta ya guardada para sincronizar" };

  await addPendingRouteStart({
    id: newOfflineId(),
    queuedAt: new Date().toISOString(),
  });
  return { success: true as const };
}

async function storeBlob(blob: Blob): Promise<string> {
  const id = newOfflineId();
  const data = await blob.arrayBuffer();
  await addOfflineBlob({ id, data, mime: blob.type || "application/octet-stream" });
  return id;
}

export async function queueDelivery(
  input: Omit<PendingDelivery, "id" | "queuedAt">,
) {
  const existing = await isDeliveryQueued(input.envioId);
  if (existing) return { error: "Este pedido ya está guardado para sincronizar" };

  await addPendingDelivery({
    ...input,
    id: newOfflineId(),
    queuedAt: new Date().toISOString(),
  });
  return { success: true as const };
}

export async function queueEntregaOffline(input: {
  envioId: string;
  destinatario: string;
  nota?: string;
  lat?: number;
  lng?: number;
  fotoBlob?: Blob;
  fotoMime?: string;
  firmaBlob?: Blob;
}) {
  let fotoBlobId: string | undefined;
  let firmaBlobId: string | undefined;

  if (input.fotoBlob) {
    fotoBlobId = await storeBlob(input.fotoBlob);
  }
  if (input.firmaBlob) {
    firmaBlobId = await storeBlob(input.firmaBlob);
  }

  const result = await queueDelivery({
    envioId: input.envioId,
    destinatario: input.destinatario,
    estado: "ENTREGADO",
    fotoBlobId,
    firmaBlobId,
    fotoMime: input.fotoMime ?? "image/jpeg",
    firmaMime: "image/png",
    nota: input.nota,
    lat: input.lat,
    lng: input.lng,
  });

  if ("success" in result && result.success) {
    dispatchLocalEstado({ envioId: input.envioId, estado: "ENTREGADO" });
  }

  return result;
}

export async function queueFalloOffline(input: {
  envioId: string;
  destinatario: string;
  nota: string;
  lat?: number;
  lng?: number;
}) {
  const result = await queueDelivery({
    envioId: input.envioId,
    destinatario: input.destinatario,
    estado: "FALLIDO",
    nota: input.nota,
    lat: input.lat,
    lng: input.lng,
  });

  if ("success" in result && result.success) {
    dispatchLocalEstado({ envioId: input.envioId, estado: "FALLIDO" });
  }

  return result;
}

async function blobFromDelivery(item: PendingDelivery, kind: "foto" | "firma") {
  const blobId = kind === "foto" ? item.fotoBlobId : item.firmaBlobId;
  const base64 = kind === "foto" ? item.fotoBase64 : item.firmaBase64;
  const mime =
    kind === "foto"
      ? (item.fotoMime ?? "image/jpeg")
      : (item.firmaMime ?? "image/png");
  const name = kind === "foto" ? "entrega-offline.jpg" : "firma-offline.png";

  if (blobId) {
    const stored = await getOfflineBlob(blobId);
    if (!stored) throw new Error(`Blob ${kind} no encontrado`);
    return arrayBufferToFile(stored.data, stored.mime, name);
  }

  if (base64) {
    return base64ToFile(base64, mime, name);
  }

  return null;
}

async function flushGpsPing(ping: PendingGpsPing) {
  const res = await fetch("/api/chofer/ubicacion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lat: ping.lat,
      lng: ping.lng,
      accuracy: ping.accuracy,
      rutaId: ping.rutaId,
    }),
  });
  if (!res.ok) throw new Error("GPS sync failed");
  await removeGpsPing(ping.id);
}

async function flushDelivery(item: PendingDelivery) {
  let fotoUrl: string | undefined;
  let firmaUrl: string | undefined;

  const fotoFile = await blobFromDelivery(item, "foto");
  if (fotoFile) {
    const fd = new FormData();
    fd.append("file", fotoFile);
    const upload = await uploadFotoEntrega(fd);
    if ("error" in upload && upload.error) throw new Error(upload.error);
    if (!("url" in upload) || !upload.url) throw new Error("Upload foto falló");
    fotoUrl = upload.url;
    if (item.fotoBlobId) await removeOfflineBlob(item.fotoBlobId);
  }

  const firmaFile = await blobFromDelivery(item, "firma");
  if (firmaFile) {
    const fd = new FormData();
    fd.append("file", firmaFile);
    const upload = await uploadFirmaEntrega(fd);
    if ("error" in upload && upload.error) throw new Error(upload.error);
    if (!("url" in upload) || !upload.url) throw new Error("Upload firma falló");
    firmaUrl = upload.url;
    if (item.firmaBlobId) await removeOfflineBlob(item.firmaBlobId);
  }

  const result = await marcarEvento({
    envioId: item.envioId,
    estado: item.estado,
    foto: fotoUrl,
    firma: firmaUrl,
    nota: item.nota,
    lat: item.lat,
    lng: item.lng,
  });

  if ("error" in result && result.error) throw new Error(result.error);
  await removePendingDelivery(item.id);
}

async function flushRouteStart() {
  const pending = await listPendingRouteStarts();
  if (pending.length === 0) return;

  const result = await salirARuta();
  if ("error" in result && result.error) throw new Error(result.error);

  for (const item of pending) {
    await removePendingRouteStart(item.id);
  }
}

export type FlushResult = {
  gpsSynced: number;
  deliveriesSynced: number;
  routeStartsSynced: number;
  errors: string[];
};

let flushing = false;

export async function flushOfflineQueue(): Promise<FlushResult> {
  const online = await isEffectivelyOnline();
  if (!online || flushing) {
    return { gpsSynced: 0, deliveriesSynced: 0, routeStartsSynced: 0, errors: [] };
  }

  flushing = true;
  const result: FlushResult = {
    gpsSynced: 0,
    deliveriesSynced: 0,
    routeStartsSynced: 0,
    errors: [],
  };

  try {
    const routeStarts = await listPendingRouteStarts();
    if (routeStarts.length > 0) {
      try {
        await flushRouteStart();
        result.routeStartsSynced = routeStarts.length;
      } catch (e) {
        result.errors.push(
          e instanceof Error ? e.message : "Error sync salida a ruta",
        );
      }
    }

    const gpsPings = await listGpsPings();
    for (const ping of gpsPings) {
      try {
        await flushGpsPing(ping);
        result.gpsSynced++;
      } catch (e) {
        result.errors.push(
          e instanceof Error ? e.message : "Error sync GPS",
        );
      }
    }

    const deliveries = await listPendingDeliveries();
    for (const item of deliveries) {
      try {
        await flushDelivery(item);
        result.deliveriesSynced++;
      } catch (e) {
        result.errors.push(
          `${item.destinatario}: ${e instanceof Error ? e.message : "Error sync"}`,
        );
      }
    }
  } finally {
    flushing = false;
  }

  return result;
}

/** Atajo para chequear online antes de acciones críticas */
export async function shouldUseOfflineQueue() {
  if (!isBrowserOnline()) return true;
  return !(await isEffectivelyOnline());
}
