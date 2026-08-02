import type { EstadoEnvio } from "@/generated/prisma/client";

export type LiveEvento = {
  id: string;
  envioId: string;
  destinatario: string;
  codigo: string;
  estado: EstadoEnvio;
  nota: string | null;
  createdAt: string;
};

export type LiveRuta = {
  id: string;
  chofer: string;
  total: number;
  entregados: number;
  enCamino: number;
  progress: number;
};

export type LivePoint = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  estado?: EstadoEnvio;
  orden?: number;
  kind?: "destino" | "chofer";
};

export type LiveChoferPosition = {
  choferId: string;
  rutaId: string;
  nombre: string;
  lat: number;
  lng: number;
  updatedAt: string;
};

export type LiveSnapshot = {
  updatedAt: string;
  counts: Record<EstadoEnvio, number>;
  rutasActivas: LiveRuta[];
  eventosRecientes: LiveEvento[];
  points: LivePoint[];
  choferes: LiveChoferPosition[];
};

export type SeguimientoMapa = {
  destino: {
    lat: number;
    lng: number;
    label: string;
    sublabel?: string;
  };
  chofer?: {
    lat: number;
    lng: number;
    label: string;
    updatedAt: string;
  };
};

export type SeguimientoLiveData = {
  updatedAt: string;
  codigo: string;
  destinatario: string;
  direccion?: string;
  estado: EstadoEnvio;
  eventos: {
    id: string;
    estado: EstadoEnvio;
    nota: string | null;
    createdAt: string;
  }[];
  /** null si entregado/fallido o sin coords */
  mapa: SeguimientoMapa | null;
  /**
   * Paradas pendientes antes de la del destinatario.
   * null si no hay ruta, o el envío ya terminó.
   */
  cola: {
    enviosAntes: number;
    totalPendientes: number;
  } | null;
};
