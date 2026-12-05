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
  updatePendingDelivery,
} from "@/lib/chofer-offline/db";
import type {
  PendingDelivery,
  PendingDeliveryCobro,
  PendingGpsPing,
} from "@/lib/chofer-offline/types";
import {
  dispatchClearLocalEstado,
  dispatchLocalEstado,
} from "@/lib/chofer-offline/route-cache";
import {
  arrayBufferToFile,
  base64ToFile,
  isBrowserOnline,
  isEffectivelyOnline,
  newOfflineId,
} from "@/lib/chofer-offline/utils";
import {
  SyncRechazadoError,
  clasificarErrorSync,
  itemTrasErrorSync,
  mensajeErrorSync,
} from "@/lib/chofer-offline/sync-errors";
import type { ReceptorTipoValue } from "@/lib/envio/receptor";

export { getOfflineCounts, isDeliveryQueued, isRouteStartQueued };

async function removeDeliveryWithBlobs(item: PendingDelivery) {
  if (item.fotoBlobId) await removeOfflineBlob(item.fotoBlobId);
  if (item.firmaBlobId) await removeOfflineBlob(item.firmaBlobId);
  await removePendingDelivery(item.id);
}

/** Descarta UNA entrega guardada (por id de la cola). La parada vuelve a quedar pendiente. */
export async function discardPendingDeliveryById(id: string) {
  const all = await listPendingDeliveries();
  const match = all.find((d) => d.id === id);
  if (!match) return { error: "No hay entrega guardada" };
  await removeDeliveryWithBlobs(match);
  dispatchClearLocalEstado([match.envioId]);
  return { success: true as const, envioId: match.envioId };
}

export async function discardPendingDelivery(envioId: string) {
  const all = await listPendingDeliveries();
  const match = all.find((d) => d.envioId === envioId);
  if (!match) return { error: "No hay entrega pendiente" };
  return discardPendingDeliveryById(match.id);
}

export async function discardAllPendingDeliveries() {
  const all = await listPendingDeliveries();
  for (const item of all) {
    await removeDeliveryWithBlobs(item);
  }
  dispatchClearLocalEstado(all.map((d) => d.envioId));
  return { success: true as const, discarded: all.length };
}

/** Entregas rechazadas por el servidor (para mostrar en el banner). */
export async function listFailedDeliveries() {
  const all = await listPendingDeliveries();
  return all
    .filter((d) => d.status === "failed")
    .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
}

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
    status: "pending",
  });
  return { success: true as const };
}

export async function queueEntregaOffline(input: {
  envioId: string;
  destinatario: string;
  dni: string;
  receptorTipo: ReceptorTipoValue;
  receptorNombre?: string | null;
  cobro?: PendingDeliveryCobro;
  entregarSinCobrarMotivo?: string;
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
    dni: input.dni,
    receptorTipo: input.receptorTipo,
    receptorNombre: input.receptorNombre ?? undefined,
    cobro: input.cobro,
    entregarSinCobrarMotivo: input.entregarSinCobrarMotivo,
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
  } else {
    if (fotoBlobId) await removeOfflineBlob(fotoBlobId);
    if (firmaBlobId) await removeOfflineBlob(firmaBlobId);
  }

  return result;
}

export async function queueFalloOffline(input: {
  envioId: string;
  destinatario: string;
  nota: string;
  lat?: number;
  lng?: number;
  fotoBlob?: Blob;
  fotoMime?: string;
}) {
  let fotoBlobId: string | undefined;
  if (input.fotoBlob) {
    fotoBlobId = await storeBlob(input.fotoBlob);
  }

  const result = await queueDelivery({
    envioId: input.envioId,
    destinatario: input.destinatario,
    estado: "FALLIDO",
    nota: input.nota,
    lat: input.lat,
    lng: input.lng,
    fotoBlobId,
    fotoMime: input.fotoMime ?? (input.fotoBlob ? "image/jpeg" : undefined),
  });

  if ("success" in result && result.success) {
    dispatchLocalEstado({ envioId: input.envioId, estado: "FALLIDO" });
  } else if (fotoBlobId) {
    await removeOfflineBlob(fotoBlobId);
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
    if (!stored) {
      throw new SyncRechazadoError(
        `No se encontró la ${kind} guardada en el celular. Descartala y volvé a marcarla.`,
      );
    }
    return arrayBufferToFile(stored.data, stored.mime, name);
  }

  if (base64) {
    return base64ToFile(base64, mime, name);
  }

  return null;
}

/**
 * Sube una evidencia y deja la URL guardada en el item antes de borrar el blob,
 * así un corte posterior no pierde la foto ni la vuelve a subir.
 */
async function uploadEvidence(
  item: PendingDelivery,
  kind: "foto" | "firma",
): Promise<PendingDelivery> {
  const already = kind === "foto" ? item.fotoUrl : item.firmaUrl;
  if (already) return item;

  const file = await blobFromDelivery(item, kind);
  if (!file) return item;

  const fd = new FormData();
  fd.append("file", file);
  const upload =
    kind === "foto" ? await uploadFotoEntrega(fd) : await uploadFirmaEntrega(fd);
  if ("error" in upload && upload.error) {
    throw new SyncRechazadoError(upload.error);
  }
  if (!("url" in upload) || !upload.url) {
    throw new Error(`No se pudo subir la ${kind}`);
  }

  const next: PendingDelivery =
    kind === "foto"
      ? { ...item, fotoUrl: upload.url, fotoBlobId: undefined, fotoBase64: undefined }
      : { ...item, firmaUrl: upload.url, firmaBlobId: undefined, firmaBase64: undefined };
  await updatePendingDelivery(next, { notify: false });
  const blobId = kind === "foto" ? item.fotoBlobId : item.firmaBlobId;
  if (blobId) await removeOfflineBlob(blobId);
  return next;
}

async function flushDelivery(original: PendingDelivery) {
  if (original.estado === "ENTREGADO" && !original.dni?.trim()) {
    throw new SyncRechazadoError(
      "Esta entrega se guardó sin documento. Descartala y volvé a marcarla con DNI.",
    );
  }

  let item = await uploadEvidence(original, "foto");
  item = await uploadEvidence(item, "firma");

  const result = await marcarEvento({
    envioId: item.envioId,
    estado: item.estado,
    foto: item.fotoUrl,
    firma: item.firmaUrl,
    dni: item.dni,
    receptorTipo: item.receptorTipo,
    receptorNombre: item.receptorNombre,
    nota: item.nota,
    lat: item.lat,
    lng: item.lng,
    ...(item.entregarSinCobrarMotivo
      ? { entregarSinCobrarMotivo: item.entregarSinCobrarMotivo }
      : item.cobro
        ? { cobro: item.cobro }
        : {}),
  });

  if ("error" in result && result.error) {
    throw new SyncRechazadoError(result.error);
  }
  await removePendingDelivery(item.id);
}

async function flushRouteStart() {
  const pending = await listPendingRouteStarts();
  if (pending.length === 0) return;

  const result = await salirARuta();
  if ("error" in result && result.error) {
    // Error de negocio (ej. ya no hay paradas por iniciar): no tiene sentido
    // reintentarlo para siempre. Se descarta y se avisa.
    for (const item of pending) {
      await removePendingRouteStart(item.id);
    }
    throw new SyncRechazadoError(result.error);
  }

  for (const item of pending) {
    await removePendingRouteStart(item.id);
  }
}

export type FlushRejected = {
  queueId: string;
  envioId: string;
  destinatario: string;
  message: string;
};

export type FlushResult = {
  gpsSynced: number;
  deliveriesSynced: number;
  routeStartsSynced: number;
  /** envioIds que llegaron al servidor en este flush. */
  syncedEnvioIds: string[];
  /** Entregas que el servidor rechazó y quedaron marcadas como fallidas. */
  rejected: FlushRejected[];
  /** Errores para mostrar (rechazos y errores del servidor). */
  errors: string[];
  /** Se cortó por falta de red: lo que quedó sigue pendiente. */
  offline: boolean;
};

function emptyFlushResult(offline: boolean): FlushResult {
  return {
    gpsSynced: 0,
    deliveriesSynced: 0,
    routeStartsSynced: 0,
    syncedEnvioIds: [],
    rejected: [],
    errors: [],
    offline,
  };
}

let flushing = false;

/**
 * Envía la cola offline.
 * - Error de red: corta y deja todo pendiente.
 * - Error de negocio: marca esa entrega como fallida (no se reintenta sola).
 * - Error del servidor: reintenta en próximos flush; tras varios, la marca fallida.
 * `includeFailed`: reintento manual (botón Reintentar) que incluye las fallidas.
 */
export async function flushOfflineQueue(
  opts: { includeFailed?: boolean } = {},
): Promise<FlushResult> {
  if (flushing) return emptyFlushResult(false);
  const online = await isEffectivelyOnline();
  if (!online) return emptyFlushResult(true);

  flushing = true;
  const result = emptyFlushResult(false);

  try {
    const routeStarts = await listPendingRouteStarts();
    if (routeStarts.length > 0) {
      try {
        await flushRouteStart();
        result.routeStartsSynced = routeStarts.length;
      } catch (e) {
        if (clasificarErrorSync(e) === "red") {
          result.offline = true;
          return result;
        }
        result.errors.push(
          `Salida a ruta: ${e instanceof Error ? e.message : "no se pudo sincronizar"}`,
        );
      }
    }

    const gpsPings = await listGpsPings();
    for (const ping of gpsPings) {
      try {
        await flushGpsPing(ping);
        result.gpsSynced++;
      } catch {
        // GPS no bloquea ni muestra error al chofer
        try {
          await removeGpsPing(ping.id);
        } catch {
          /* ignore */
        }
      }
    }

    const deliveries = await listPendingDeliveries();
    for (const item of deliveries) {
      if (item.status === "failed" && !opts.includeFailed) continue;
      try {
        await flushDelivery(item);
        result.deliveriesSynced++;
        result.syncedEnvioIds.push(item.envioId);
      } catch (e) {
        const clase = clasificarErrorSync(e);
        if (clase === "red") {
          result.offline = true;
          break;
        }
        const message = mensajeErrorSync(e);
        // Releer: uploadEvidence pudo haber guardado la URL de la foto.
        const latest =
          (await listPendingDeliveries()).find((d) => d.id === item.id) ?? item;
        const next = itemTrasErrorSync(latest, clase, message);
        await updatePendingDelivery(next, { notify: next.status === "failed" });
        if (next.status === "failed") {
          dispatchClearLocalEstado([item.envioId]);
          result.rejected.push({
            queueId: item.id,
            envioId: item.envioId,
            destinatario: item.destinatario,
            message,
          });
        }
        result.errors.push(`${item.destinatario}: ${message}`);
      }
    }
  } finally {
    flushing = false;
  }

  return result;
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
  // GPS es best-effort: 401/403/ruta vieja → tirar ping, no molestar al chofer
  if (res.status === 401 || res.status === 403) {
    await removeGpsPing(ping.id);
    return;
  }
  if (!res.ok) {
    await removeGpsPing(ping.id);
    return;
  }
  await removeGpsPing(ping.id);
}

/** Atajo para chequear online antes de acciones críticas */
export async function shouldUseOfflineQueue() {
  if (!isBrowserOnline()) return true;
  return !(await isEffectivelyOnline());
}
