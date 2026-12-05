import type { EstadoEnvio } from "@/generated/prisma/client";
import type { SeguimientoMapa } from "@/lib/live-types";
import type { TiendaPublica } from "@/lib/seguimiento-tienda";

/** Evento del historial apto para el destinatario (sin notas internas). */
export type SeguimientoEventoPublico = {
  id: string;
  estado: EstadoEnvio;
  titulo: string;
  /** Solo el motivo predefinido de un FALLIDO; nunca texto libre del operador o chofer. */
  detalle: string | null;
  createdAt: string;
};

/** Lo que ve (y consulta cada 15 s) la página pública /seguimiento/[codigo]. */
export type SeguimientoLiveData = {
  /** Último dato real: evento, cambio del envío o posición del chofer (no la hora de la consulta). */
  updatedAt: string;
  codigo: string;
  destinatario: string;
  direccion?: string;
  estado: EstadoEnvio;
  /** false en estados finales (ENTREGADO, FALLIDO, CANCELADO): no se sigue consultando. */
  enVivo: boolean;
  eventos: SeguimientoEventoPublico[];
  /** null si entregado/fallido o sin coords */
  mapa: SeguimientoMapa | null;
  /**
   * Pedidos antes del destinatario en la cola del chofer.
   * Solo se usa `enviosAntes` en UI (sin total de pendientes del chofer).
   * null si no hay ruta o el envío ya terminó.
   */
  cola: {
    enviosAntes: number;
    totalPendientes: number;
  } | null;
  /** Tienda que vendió el pedido (null en envíos particulares). */
  tienda: TiendaPublica | null;
  /** Ventana horaria / entrega estimada, en hora AR (ej. "4 dic 2026, de 14:00 a 18:00"). */
  entregaEstimada: string | null;
  /** FALLIDO: motivo predefinido, si lo hay. */
  motivoFallido: string | null;
};
