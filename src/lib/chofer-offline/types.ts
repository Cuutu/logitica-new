import type { EstadoEnvio, ReceptorTipo } from "@/generated/prisma/client";

export type PendingGpsPing = {
  id: string;
  lat: number;
  lng: number;
  accuracy?: number;
  rutaId: string;
  at: string;
};

export type PendingDeliveryCobro = {
  importe: string;
  medioPago: string;
  tenedorFondos: string;
  /** Misma key en cada reintento: el servidor no duplica el cobro. */
  idempotencyKey: string;
};

export type PendingDelivery = {
  id: string;
  envioId: string;
  destinatario: string;
  estado: "ENTREGADO" | "FALLIDO";
  /** DNI completo de quien recibió — solo en cola local hasta sync. */
  dni?: string;
  /** Quién recibió (sin valor = titular, colas viejas). */
  receptorTipo?: ReceptorTipo;
  receptorNombre?: string;
  /** Cobro opcional cargado en el flujo de escaneo. */
  cobro?: PendingDeliveryCobro;
  entregarSinCobrarMotivo?: string;
  /** legacy v1 */
  fotoBase64?: string;
  firmaBase64?: string;
  fotoMime?: string;
  firmaMime?: string;
  /** v2 — referencia a blobs store */
  fotoBlobId?: string;
  firmaBlobId?: string;
  /** Ya subidas en un intento anterior (no se vuelven a subir). */
  fotoUrl?: string;
  firmaUrl?: string;
  nota?: string;
  lat?: number;
  lng?: number;
  queuedAt: string;
  /**
   * pending (o sin valor) = se reintenta solo.
   * failed = el servidor la rechazó: no se reintenta sola; el chofer la descarta
   * (o toca Reintentar a mano).
   */
  status?: "pending" | "failed";
  lastError?: string;
  /** Intentos con error del servidor (no de red). */
  attempts?: number;
  failedAt?: string;
};

export type PendingRouteStart = {
  id: string;
  queuedAt: string;
};

export type CachedParadaDia = {
  id: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  orden: number | null;
  notasEntrega: string | null;
  ventanaDesde: string | null;
  ventanaHasta: string | null;
  rutaId: string;
  ordenDisplay: number;
  tipoOrigen?: "CLIENTE" | "PARTICULAR";
  pagador?: "REMITENTE" | "DESTINATARIO" | null;
  precioServicio?: number | null;
  medioPagoPrevisto?: string | null;
  estadoCobro?: string | null;
  entregadoSinCobrarMotivo?: string | null;
  localidad?: string | null;
  lat?: number | null;
  lng?: number | null;
  clienteNombre?: string | null;
  numeroPedido?: string | null;
  postergadoAt?: string | null;
};

export type CachedChoferDia = {
  rutas: { id: string; createdAt: string }[];
  envios: CachedParadaDia[];
  primaryRutaId: string;
  rutaCount: number;
  rutaIniciada: boolean;
  puedeIniciar: boolean;
  completadas: number;
  paradaActiva?: CachedParadaDia;
  progress: number;
  cachedAt: string;
};

export type OfflineBlob = {
  id: string;
  data: ArrayBuffer;
  mime: string;
};

export const OFFLINE_CHANGED_EVENT = "chofer-offline-changed";
