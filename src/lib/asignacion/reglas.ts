/**
 * Motor de asignación por territorio (polígono).
 * Overlap: varios polígonos contienen el punto → menos carga; desempate id.
 */

import { pointInPolygon, type LatLng } from "@/lib/asignacion/polygon";

export type ReglaTerritorio = {
  id: string;
  choferId: string;
  polygon: LatLng[];
  prioridad?: number;
};

export type EnvioParaAsignar = {
  id: string;
  lat: number | null;
  lng: number | null;
  /** Fallback legacy si no hay coords / sin poly match */
  zonaId?: string | null;
};

export type PreviewAsignacion = {
  asignaciones: { choferId: string; envioIds: string[] }[];
  sinCoords: string[];
  sinRegla: string[];
  /** Envios que cayeron en 2+ polígonos */
  overlap: string[];
};

export function pickChoferFromCandidates(input: {
  candidatos: { choferId: string; prioridad?: number }[];
  cargaByChofer: Map<string, number>;
}): string | null {
  if (input.candidatos.length === 0) return null;
  const sorted = input.candidatos.slice().sort((a, b) => {
    const cargaA = input.cargaByChofer.get(a.choferId) ?? 0;
    const cargaB = input.cargaByChofer.get(b.choferId) ?? 0;
    if (cargaA !== cargaB) return cargaA - cargaB;
    const pA = a.prioridad ?? 100;
    const pB = b.prioridad ?? 100;
    if (pA !== pB) return pA - pB;
    return a.choferId.localeCompare(b.choferId);
  });
  return sorted[0]?.choferId ?? null;
}

export function findMatchingReglas(
  lat: number,
  lng: number,
  reglas: ReglaTerritorio[],
): ReglaTerritorio[] {
  return reglas.filter((r) => pointInPolygon(lat, lng, r.polygon));
}

export function buildPreviewAsignacion(input: {
  envios: EnvioParaAsignar[];
  reglas: ReglaTerritorio[];
  cargaInicialByChofer: Map<string, number>;
}): PreviewAsignacion {
  const carga = new Map(input.cargaInicialByChofer);
  const byChofer = new Map<string, string[]>();
  const sinCoords: string[] = [];
  const sinRegla: string[] = [];
  const overlap: string[] = [];

  for (const envio of input.envios) {
    if (envio.lat == null || envio.lng == null) {
      sinCoords.push(envio.id);
      continue;
    }

    const matches = findMatchingReglas(envio.lat, envio.lng, input.reglas);
    if (matches.length === 0) {
      sinRegla.push(envio.id);
      continue;
    }
    if (matches.length > 1) overlap.push(envio.id);

    const choferId = pickChoferFromCandidates({
      candidatos: matches.map((m) => ({
        choferId: m.choferId,
        prioridad: m.prioridad,
      })),
      cargaByChofer: carga,
    });

    if (!choferId) {
      sinRegla.push(envio.id);
      continue;
    }

    const list = byChofer.get(choferId) ?? [];
    list.push(envio.id);
    byChofer.set(choferId, list);
    carga.set(choferId, (carga.get(choferId) ?? 0) + 1);
  }

  const asignaciones = [...byChofer.entries()]
    .map(([choferId, envioIds]) => ({ choferId, envioIds }))
    .sort((a, b) => a.choferId.localeCompare(b.choferId));

  return { asignaciones, sinCoords, sinRegla, overlap };
}

/** @deprecated alias — tests viejos */
export type ReglaMatch = {
  zonaId: string;
  choferId: string;
  prioridad: number;
};
