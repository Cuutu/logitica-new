export type DemoOrderStatus =
  | "pendiente"
  | "asignado"
  | "en_camino"
  | "entregado";

export type DemoOrder = {
  id: string;
  address: string;
  barrio: string;
  status: DemoOrderStatus;
  driverId: string | null;
  lat: number;
  lng: number;
  orden: number | null;
};

export type DemoDriver = {
  id: string;
  name: string;
  capacity: number;
  color: string;
};

export type DemoScreen =
  | "inicio"
  | "envios"
  | "rutas"
  | "informes"
  | "liquidaciones"
  | "clientes"
  | "choferes";

export const DEMO_TICK_MS = 9_000;

export const DEMO_STATUS_LABEL: Record<DemoOrderStatus, string> = {
  pendiente: "No asignado",
  asignado: "Asignado",
  en_camino: "En camino",
  entregado: "Entregado",
};

/** Buckets del resumen UI: pendiente+asignado → No asignado (aún no en tránsito). */
export function demoStatusBuckets(orders: DemoOrder[]) {
  let pendiente = 0;
  let en_camino = 0;
  let entregado = 0;
  for (const o of orders) {
    if (o.status === "entregado") entregado += 1;
    else if (o.status === "en_camino") en_camino += 1;
    else pendiente += 1; // pendiente | asignado
  }
  return { pendiente, en_camino, entregado };
}

export const DEMO_STATUS_TO_ENVIO = {
  pendiente: "PENDIENTE",
  asignado: "ASIGNADO",
  en_camino: "EN_CAMINO",
  entregado: "ENTREGADO",
} as const;
