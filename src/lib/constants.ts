import type { EstadoEnvio } from "@/generated/prisma/client";

export const ESTADO_ENVIO_LABELS: Record<EstadoEnvio, string> = {
  PENDIENTE: "No asignado",
  ASIGNADO: "Asignado",
  EN_CAMINO: "En camino",
  ENTREGADO: "Entregado",
  FALLIDO: "Fallido",
  REPROGRAMADO: "Reprogramado",
  CANCELADO: "Cancelado",
};

export const ESTADO_ENVIO_STYLE: Record<
  EstadoEnvio,
  { bg: string; text: string; dot: string; map: string }
> = {
  PENDIENTE: {
    bg: "border border-dashed border-slate-400/45 bg-gradient-to-b from-slate-400/15 to-slate-500/5 dark:border-slate-400/35 dark:from-slate-300/10 dark:to-transparent",
    text: "text-slate-600 dark:text-slate-200",
    dot: "bg-slate-400 ring-2 ring-slate-400/25",
    map: "#94a3b8",
  },
  ASIGNADO: {
    bg: "bg-blue-50 dark:bg-blue-500/15",
    text: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500",
    map: "#3b82f6",
  },
  EN_CAMINO: {
    bg: "bg-amber-50 dark:bg-amber-500/15",
    text: "text-amber-800 dark:text-amber-300",
    dot: "bg-amber-500",
    map: "#f59e0b",
  },
  ENTREGADO: {
    bg: "bg-emerald-50 dark:bg-emerald-500/15",
    text: "text-emerald-800 dark:text-emerald-300",
    dot: "bg-emerald-500",
    map: "#10b981",
  },
  FALLIDO: {
    bg: "bg-red-50 dark:bg-red-500/15",
    text: "text-red-700 dark:text-red-300",
    dot: "bg-red-500",
    map: "#ef4444",
  },
  REPROGRAMADO: {
    bg: "bg-violet-50 dark:bg-violet-500/15",
    text: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500",
    map: "#8b5cf6",
  },
  CANCELADO: {
    bg: "bg-zinc-100 dark:bg-zinc-500/20",
    text: "text-zinc-600 dark:text-zinc-300",
    dot: "bg-zinc-400",
    map: "#71717a",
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
  "CANCELADO",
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
  CAPTURA: "Captura",
  TIENDANUBE: "Tiendanube",
  MERCADOLIBRE: "Mercado Libre Flex",
  PORTAL: "Portal cliente",
};

export const MOTIVOS_FALLIDO = [
  "Nadie en el domicilio",
  "Dirección incorrecta",
  "Rechazado por destinatario",
  "Domicilio inaccesible",
  "Otro",
] as const;
