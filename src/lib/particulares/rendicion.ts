/**
 * @deprecated Módulo de rendiciones separado. NO USAR.
 * Cobros retenidos por el chofer se descuentan en Liquidacion (EnvioCobro.liquidacionId).
 * Tablas RendicionChofer* se conservan por migraciones ya aplicadas.
 */
import "server-only";

export async function crearRendicionChofer(_input: {
  logisticaId: string;
  choferId: string;
  periodoDesdeKey: string;
  periodoHastaKey: string;
  actorUserId: string;
  importeRendido: number;
  observaciones?: string;
}): Promise<{ error: string }> {
  return {
    error:
      "Las rendiciones separadas están deprecadas. Usá la liquidación del chofer: los cobros retenidos se descuentan ahí.",
  };
}

export async function confirmarRendicionChofer(_input: {
  rendicionId: string;
  logisticaId: string;
  actorUserId: string;
}): Promise<{ error: string }> {
  return {
    error:
      "Las rendiciones separadas están deprecadas. Usá la liquidación del chofer.",
  };
}
