import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { formatVentana } from "@/lib/email/templates/utils";

type Db = Prisma.TransactionClient;

export type EnvioParaIniciar = {
  id: string;
  estado: EstadoEnvio;
  ventanaDesde?: Date | null;
  ventanaHasta?: Date | null;
  codigo?: string;
};

/** Ruta ya salió a repartir: startedAt o alguna parada en marcha/cerrada. */
export function isRutaIniciada(
  ruta: { startedAt: Date | null },
  envios: { estado: EstadoEnvio }[],
): boolean {
  if (ruta.startedAt) return true;
  return envios.some(
    (e) =>
      e.estado === "EN_CAMINO" ||
      e.estado === "ENTREGADO" ||
      e.estado === "FALLIDO",
  );
}

/**
 * ASIGNADO → EN_CAMINO + evento.
 * Al iniciar ruta, o al sumar paradas a una ruta ya iniciada.
 */
export async function pasarAsignadosAEnCamino(
  db: Db,
  envios: EnvioParaIniciar[],
  notaPrefix = "Salió a repartir",
): Promise<string[]> {
  const pendientes = envios.filter((e) => e.estado === "ASIGNADO");
  if (pendientes.length === 0) return [];

  for (const envio of pendientes) {
    const eta =
      formatVentana(envio.ventanaDesde ?? null, envio.ventanaHasta ?? null) ||
      "hoy en tu franja";
    await db.eventoEnvio.create({
      data: {
        envioId: envio.id,
        estado: "EN_CAMINO",
        nota: `${notaPrefix} · ETA ${eta}`,
      },
    });
    await db.envio.update({
      where: { id: envio.id },
      data: { estado: "EN_CAMINO" },
    });
  }

  return pendientes.map((e) => e.id);
}

/** Marca ruta EN_CURSO + startedAt (si faltaba) y pasa ASIGNADO → EN_CAMINO. */
export async function iniciarRutaConEnviosEnCamino(
  db: Db,
  input: {
    rutaId: string;
    choferId: string;
    userId?: string;
    envios: EnvioParaIniciar[];
    now?: Date;
  },
): Promise<{ envioIds: string[] }> {
  const now = input.now ?? new Date();

  const ruta = await db.ruta.findFirst({
    where: {
      id: input.rutaId,
      choferId: input.choferId,
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
    },
    select: { id: true, startedAt: true, startedByUserId: true },
  });
  if (!ruta) return { envioIds: [] };

  await db.ruta.update({
    where: { id: ruta.id },
    data: {
      estado: "EN_CURSO",
      startedAt: ruta.startedAt ?? now,
      startedByUserId: ruta.startedByUserId ?? input.userId ?? null,
    },
  });

  const envioIds = await pasarAsignadosAEnCamino(db, input.envios);
  return { envioIds };
}

/** Hook onboarding: llamar fuera de la tx con logisticaId del chofer. */
export async function notifyOnboardingRutaDespachada(logisticaId: string) {
  const { scheduleOnboardingReconcile } = await import(
    "@/lib/onboarding/reconcile"
  );
  scheduleOnboardingReconcile(logisticaId);
}
