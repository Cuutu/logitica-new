import type { EstadoEnvio } from "@/generated/prisma/client";

/** Copy para el destinatario (no jerga ops). */
export const SEGUIMIENTO_STATUS_COPY: Record<
  EstadoEnvio,
  { label: string; detail: string }
> = {
  PENDIENTE: {
    label: "Pedido recibido",
    detail: "Ya tenemos tu envío en el sistema.",
  },
  ASIGNADO: {
    label: "Asignado a ruta",
    detail: "Un repartidor va a llevar tu pedido.",
  },
  EN_CAMINO: {
    label: "En camino",
    detail: "El repartidor está en ruta hacia tu dirección.",
  },
  ENTREGADO: {
    label: "Entregado",
    detail: "Tu pedido llegó a destino.",
  },
  FALLIDO: {
    label: "No se pudo entregar",
    // Con tienda conocida se usa fallidoDetalleConTienda (seguimiento-tienda.ts).
    detail: "Hubo un problema en la entrega. Te van a contactar para coordinar una nueva entrega.",
  },
  REPROGRAMADO: {
    label: "Reprogramado",
    detail: "La entrega se movió a otro momento.",
  },
  CANCELADO: {
    label: "Cancelado",
    detail: "Este envío fue cancelado.",
  },
};

export const SEGUIMIENTO_TIMELINE: {
  estado: EstadoEnvio;
  label: string;
}[] = [
  { estado: "PENDIENTE", label: "Pedido recibido" },
  { estado: "ASIGNADO", label: "Asignado a ruta" },
  { estado: "EN_CAMINO", label: "En camino" },
  { estado: "ENTREGADO", label: "Entregado" },
];
