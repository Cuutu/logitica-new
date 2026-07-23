import type { Rol } from "@/generated/prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      nombre: string;
      rol: Rol;
      choferId?: string;
      clienteId?: string;
      logisticaId?: string;
      logisticaNombre?: string;
      logisticaActiva?: boolean;
      logisticaLogoUrl?: string;
      logisticaColorPrimary?: string;
      userActivo?: boolean;
    };
  }
}
