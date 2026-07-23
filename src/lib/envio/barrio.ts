import { parsePlaceFromDireccion } from "@/lib/envio/resolve-place";

function addressParts(direccion: string) {
  return direccion
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Calle y número — sin barrio ni ciudad. */
export function envioCalleLabel(direccion: string): string {
  const parts = addressParts(direccion);
  return parts[0] ?? direccion.trim();
}

type EnvioPlaceFields = {
  barrio?: string | null;
  localidad?: string | null;
};

/** Barrio o localidad para operación — prioriza campos guardados. */
export function envioBarrioLabel(
  direccion: string,
  zonaNombre?: string | null,
  stored?: EnvioPlaceFields,
): string {
  const barrio = stored?.barrio?.trim();
  const localidad = stored?.localidad?.trim();
  if (barrio) return barrio;
  if (localidad) return localidad;

  const parsed = parsePlaceFromDireccion(direccion);
  if (parsed.barrio) return parsed.barrio;
  if (parsed.localidad) return parsed.localidad;

  const parts = addressParts(direccion);
  if (parts.length >= 2) {
    const candidate = parts[1];
    if (candidate && candidate.length > 1 && !/^\d{4,5}$/.test(candidate)) {
      return candidate;
    }
  }

  return zonaNombre?.trim() || "Sin ubicación";
}

/** Subtítulo opcional: localidad cuando el título es barrio. */
export function envioLocalidadLabel(
  direccion: string,
  stored?: EnvioPlaceFields,
): string | null {
  const barrio = stored?.barrio?.trim();
  const localidad = stored?.localidad?.trim();
  if (barrio && localidad && barrio !== localidad) return localidad;

  const parsed = parsePlaceFromDireccion(direccion);
  if (parsed.barrio && parsed.localidad && parsed.barrio !== parsed.localidad) {
    return parsed.localidad;
  }

  return localidad ?? null;
}
