import type { EstadoEnvio } from "@/generated/prisma/client";

export const ESTADO_ENVIO_LABELS: Record<EstadoEnvio, string> = {
  PENDIENTE: "Pendiente",
  ASIGNADO: "Asignado",
  EN_CAMINO: "En camino",
  ENTREGADO: "Entregado",
  FALLIDO: "Fallido",
  REPROGRAMADO: "Reprogramado",
};

export const ESTADO_ENVIO_STYLE: Record<
  EstadoEnvio,
  { bg: string; text: string; dot: string; map: string }
> = {
  PENDIENTE: {
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-400",
    map: "#94a3b8",
  },
  ASIGNADO: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    dot: "bg-blue-500",
    map: "#3b82f6",
  },
  EN_CAMINO: {
    bg: "bg-amber-50",
    text: "text-amber-800",
    dot: "bg-amber-500",
    map: "#f59e0b",
  },
  ENTREGADO: {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    dot: "bg-emerald-500",
    map: "#10b981",
  },
  FALLIDO: {
    bg: "bg-red-50",
    text: "text-red-700",
    dot: "bg-red-500",
    map: "#ef4444",
  },
  REPROGRAMADO: {
    bg: "bg-violet-50",
    text: "text-violet-700",
    dot: "bg-violet-500",
    map: "#8b5cf6",
  },
};

export const ESTADO_ENVIO_MAP_COLOR: Record<EstadoEnvio, string> = Object.fromEntries(
  (Object.keys(ESTADO_ENVIO_STYLE) as EstadoEnvio[]).map((k) => [
    k,
    ESTADO_ENVIO_STYLE[k].map,
  ]),
) as Record<EstadoEnvio, string>;

export const ESTADO_ENVIO_ORDER: EstadoEnvio[] = [
  "PENDIENTE",
  "ASIGNADO",
  "EN_CAMINO",
  "ENTREGADO",
];

/** Envíos cerrados — no hace falta imprimir etiqueta por defecto */
export const ESTADOS_ETIQUETA_IMPRESOS: EstadoEnvio[] = [
  "ENTREGADO",
  "FALLIDO",
];

export const DEFAULT_MAP_CENTER = {
  lat: -34.6037,
  lng: -58.3816,
};

export const ENVIO_ORIGEN_LABELS: Record<
  import("@/generated/prisma/client").EnvioOrigen,
  string
> = {
  MANUAL: "Manual",
  CSV: "CSV",
  CAPTURA: "Captura IA",
  TIENDANUBE: "Tiendanube",
  MERCADOLIBRE: "Mercado Libre Flex",
};

export const MOTIVOS_FALLIDO = [
  "Nadie en el domicilio",
  "Dirección incorrecta",
  "Rechazado por destinatario",
  "Domicilio inaccesible",
  "Otro",
] as const;
