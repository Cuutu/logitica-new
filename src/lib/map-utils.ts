import type { EstadoEnvio } from "@/generated/prisma/client";
import { ESTADO_ENVIO_MAP_COLOR } from "@/lib/constants";

export { ESTADO_ENVIO_MAP_COLOR };

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  sublabel?: string;
  estado?: EstadoEnvio;
  orden?: number;
  kind?: "destino" | "chofer";
};

export { DEFAULT_MAP_CENTER } from "@/lib/constants";
