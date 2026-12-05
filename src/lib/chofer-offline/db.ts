import type {
  CachedChoferDia,
  OfflineBlob,
  PendingDelivery,
  PendingGpsPing,
  PendingRouteStart,
} from "@/lib/chofer-offline/types";
import { OFFLINE_CHANGED_EVENT } from "@/lib/chofer-offline/types";

const DB_NAME = "reparto-chofer-offline";
const DB_VERSION = 2;
const GPS_STORE = "gps";
const DELIVERY_STORE = "deliveries";
const ROUTE_CACHE_STORE = "route-cache";
const ROUTE_START_STORE = "route-starts";
const BLOBS_STORE = "blobs";

function notifyChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OFFLINE_CHANGED_EVENT));
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      const oldVersion = event.oldVersion;

      if (!db.objectStoreNames.contains(GPS_STORE)) {
        db.createObjectStore(GPS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(DELIVERY_STORE)) {
        db.createObjectStore(DELIVERY_STORE, { keyPath: "id" });
      }

      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(ROUTE_CACHE_STORE)) {
          db.createObjectStore(ROUTE_CACHE_STORE, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(ROUTE_START_STORE)) {
          db.createObjectStore(ROUTE_START_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(BLOBS_STORE)) {
          db.createObjectStore(BLOBS_STORE, { keyPath: "id" });
        }
      }
    };
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

const ROUTE_CACHE_KEY = "dia";

export async function setRouteCache(data: CachedChoferDia) {
  await withStore(ROUTE_CACHE_STORE, "readwrite", (s) =>
    s.put({ key: ROUTE_CACHE_KEY, data }),
  );
}

export async function getRouteCache(): Promise<CachedChoferDia | null> {
  const row = await withStore<{ key: string; data: CachedChoferDia } | undefined>(
    ROUTE_CACHE_STORE,
    "readonly",
    (s) => s.get(ROUTE_CACHE_KEY),
  );
  return row?.data ?? null;
}

export async function addOfflineBlob(blob: OfflineBlob) {
  await withStore(BLOBS_STORE, "readwrite", (s) => s.put(blob));
}

export async function getOfflineBlob(id: string): Promise<OfflineBlob | undefined> {
  return withStore<OfflineBlob | undefined>(BLOBS_STORE, "readonly", (s) =>
    s.get(id),
  );
}

export async function removeOfflineBlob(id: string) {
  await withStore(BLOBS_STORE, "readwrite", (s) => s.delete(id));
}

export async function addGpsPing(ping: PendingGpsPing) {
  await withStore(GPS_STORE, "readwrite", (s) => s.put(ping));
  notifyChange();
}

export async function listGpsPings(): Promise<PendingGpsPing[]> {
  return withStore(GPS_STORE, "readonly", (s) => s.getAll());
}

export async function removeGpsPing(id: string) {
  await withStore(GPS_STORE, "readwrite", (s) => s.delete(id));
  notifyChange();
}

export async function addPendingDelivery(item: PendingDelivery) {
  await withStore(DELIVERY_STORE, "readwrite", (s) => s.put(item));
  notifyChange();
}

export async function listPendingDeliveries(): Promise<PendingDelivery[]> {
  return withStore(DELIVERY_STORE, "readonly", (s) => s.getAll());
}

/** Reescribe un item de la cola (mismo id). `notify: false` para cambios internos del sync. */
export async function updatePendingDelivery(
  item: PendingDelivery,
  opts: { notify?: boolean } = {},
) {
  await withStore(DELIVERY_STORE, "readwrite", (s) => s.put(item));
  if (opts.notify !== false) notifyChange();
}

export async function removePendingDelivery(id: string) {
  await withStore(DELIVERY_STORE, "readwrite", (s) => s.delete(id));
  notifyChange();
}

export async function isDeliveryQueued(envioId: string): Promise<boolean> {
  const all = await listPendingDeliveries();
  return all.some((d) => d.envioId === envioId);
}

export async function addPendingRouteStart(item: PendingRouteStart) {
  const existing = await listPendingRouteStarts();
  if (existing.length > 0) return;
  await withStore(ROUTE_START_STORE, "readwrite", (s) => s.put(item));
  notifyChange();
}

export async function listPendingRouteStarts(): Promise<PendingRouteStart[]> {
  return withStore(ROUTE_START_STORE, "readonly", (s) => s.getAll());
}

export async function removePendingRouteStart(id: string) {
  await withStore(ROUTE_START_STORE, "readwrite", (s) => s.delete(id));
  notifyChange();
}

export async function isRouteStartQueued(): Promise<boolean> {
  const all = await listPendingRouteStarts();
  return all.length > 0;
}

export async function getOfflineCounts() {
  const [gps, deliveries, routeStarts] = await Promise.all([
    listGpsPings(),
    listPendingDeliveries(),
    listPendingRouteStarts(),
  ]);
  const failed = deliveries.filter((d) => d.status === "failed");
  return {
    gps: gps.length,
    /** Entregas que se siguen reintentando solas. */
    deliveries: deliveries.length - failed.length,
    /** Entregas rechazadas por el servidor (esperan que el chofer las descarte). */
    failedDeliveries: failed.length,
    routeStarts: routeStarts.length,
  };
}
