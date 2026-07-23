import type { EstadoEnvio } from "@/generated/prisma/client";

export type PendingGpsPing = {
  id: string;
  lat: number;
  lng: number;
  accuracy?: number;
  rutaId: string;
  at: string;
};

export type PendingDelivery = {
  id: string;
  envioId: string;
  destinatario: string;
  estado: "ENTREGADO" | "FALLIDO";
  /** DNI completo — solo en cola local hasta sync. */
  dni?: string;
  /** legacy v1 */
  fotoBase64?: string;
  firmaBase64?: string;
  fotoMime?: string;
  firmaMime?: string;
  /** v2 — referencia a blobs store */
  fotoBlobId?: string;
  firmaBlobId?: string;
  nota?: string;
  lat?: number;
  lng?: number;
  queuedAt: string;
};

export type PendingRouteStart = {
  id: string;
  queuedAt: string;
};

export type CachedChoferDia = {
  rutas: { id: string; createdAt: string }[];
  envios: Array<{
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
  }>;
  primaryRutaId: string;
  rutaCount: number;
  rutaIniciada: boolean;
  puedeIniciar: boolean;
  completadas: number;
  paradaActiva?: {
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
  };
  progress: number;
  cachedAt: string;
};

export type OfflineBlob = {
  id: string;
  data: ArrayBuffer;
  mime: string;
};

export const OFFLINE_CHANGED_EVENT = "chofer-offline-changed";
