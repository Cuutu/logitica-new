import { geocodeAddress } from "@/lib/geocoding";
import {
  enrichDireccionWithGeo,
  geocodeVariants,
  googleGeocodeDetailed,
  googleReverseGeocodeDetailed,
  isGoogleGeocodingConfigured,
  type GoogleGeocodeDetailed,
} from "@/lib/geocoding-google";
import { resolvePlaceWithAi } from "@/lib/vision-extract";

export type ResolvedPlace = {
  barrio: string | null;
  localidad: string | null;
  lat: number | null;
  lng: number | null;
  direccion: string;
};

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function isPostalCode(value: string) {
  return /^\d{4}$/.test(value.trim());
}

const GENERIC_PLACE =
  /\b(caba|capital federal|ciudad autonoma de buenos aires|ciudad autónoma de buenos aires|buenos aires|argentina|gba|amba)\b/i;

function isGenericPlace(value: string) {
  const v = value.trim();
  if (!v || isPostalCode(v)) return true;
  return GENERIC_PLACE.test(normalize(v));
}

function cabaLabel(value: string) {
  return /\b(caba|capital federal|ciudad autonoma)\b/i.test(normalize(value))
    ? "CABA"
    : null;
}

/** Heurística sobre partes separadas por coma. */
export function parsePlaceFromDireccion(direccion: string): {
  barrio: string | null;
  localidad: string | null;
} {
  const parts = direccion
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return { barrio: null, localidad: null };
  }

  let barrio: string | null = null;
  let localidad: string | null = null;

  for (const part of parts.slice(1)) {
    const caba = cabaLabel(part);
    if (caba) {
      localidad ??= caba;
      continue;
    }
    if (isGenericPlace(part)) continue;

    if (!barrio) {
      barrio = part;
    } else if (!localidad) {
      localidad = part;
      break;
    }
  }

  return { barrio, localidad };
}

function mergePlace(
  current: { barrio: string | null; localidad: string | null },
  next: { barrio?: string | null; localidad?: string | null },
) {
  return {
    barrio: current.barrio?.trim() || next.barrio?.trim() || null,
    localidad: current.localidad?.trim() || next.localidad?.trim() || null,
  };
}

function fromGoogleDetailed(geo: GoogleGeocodeDetailed) {
  const localidad =
    geo.localidad?.trim() ||
    geo.partido?.trim() ||
    (/\bciudad autonoma|caba/i.test(geo.provincia ?? "")
      ? "CABA"
      : null);

  return {
    barrio: geo.barrio?.trim() || null,
    localidad,
    lat: geo.lat,
    lng: geo.lng,
  };
}

function lastResortLocalidad(direccion: string): string | null {
  const parts = direccion
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 1; i--) {
    const part = parts[i];
    if (isPostalCode(part)) continue;
    if (/^argentina$/i.test(part)) continue;
    const caba = cabaLabel(part);
    if (caba) return caba;
    if (!isGenericPlace(part)) return part;
  }
  return null;
}

export function hasResolvablePlace(input: {
  barrio?: string | null;
  localidad?: string | null;
  direccion: string;
}) {
  if (input.barrio?.trim() || input.localidad?.trim()) return true;
  const parsed = parsePlaceFromDireccion(input.direccion);
  return Boolean(parsed.barrio || parsed.localidad);
}

/** Garantiza barrio o localidad para operación. */
export function ensureMinimumPlace(
  place: { barrio: string | null; localidad: string | null },
  direccion: string,
): { barrio: string | null; localidad: string | null } {
  if (place.barrio || place.localidad) return place;

  const parsed = parsePlaceFromDireccion(direccion);
  if (parsed.barrio || parsed.localidad) return parsed;

  const fallback = lastResortLocalidad(direccion);
  if (fallback) {
    return { barrio: null, localidad: fallback };
  }

  return place;
}

export async function resolveEnvioPlace(input: {
  direccion: string;
  lat?: number | null;
  lng?: number | null;
  barrio?: string | null;
  localidad?: string | null;
}): Promise<ResolvedPlace> {
  let direccion = input.direccion.trim();
  let lat = input.lat ?? null;
  let lng = input.lng ?? null;

  let place = mergePlace(
    { barrio: input.barrio ?? null, localidad: input.localidad ?? null },
    parsePlaceFromDireccion(direccion),
  );

  if (isGoogleGeocodingConfigured()) {
    let detailed: GoogleGeocodeDetailed | null = null;

    for (const variant of geocodeVariants(direccion)) {
      detailed = await googleGeocodeDetailed(variant);
      if (detailed) break;
    }

    if (detailed) {
      const fromGeo = fromGoogleDetailed(detailed);
      place = mergePlace(place, fromGeo);
      lat = lat ?? fromGeo.lat;
      lng = lng ?? fromGeo.lng;

      if (!hasResolvablePlace({ ...place, direccion })) {
        direccion = enrichDireccionWithGeo(direccion, detailed);
        place = mergePlace(place, parsePlaceFromDireccion(direccion));
      } else if (!place.barrio && detailed.barrio) {
        direccion = enrichDireccionWithGeo(direccion, detailed);
      }
    }

    if (
      lat != null &&
      lng != null &&
      !place.barrio &&
      !place.localidad
    ) {
      const reverse = await googleReverseGeocodeDetailed(lat, lng);
      if (reverse) {
        place = mergePlace(place, fromGoogleDetailed(reverse));
      }
    }
  }

  if (lat == null || lng == null) {
    const coords = await geocodeAddress(direccion);
    if (coords) {
      lat = coords.lat;
      lng = coords.lng;
    }
  }

  place = ensureMinimumPlace(place, direccion);

  if (!place.barrio && !place.localidad) {
    try {
      const ai = await resolvePlaceWithAi(direccion);
      place = mergePlace(place, ai);
    } catch (e) {
      console.error("[resolveEnvioPlace] IA falló", e);
    }
  }

  place = ensureMinimumPlace(place, direccion);

  return {
    barrio: place.barrio,
    localidad: place.localidad,
    lat,
    lng,
    direccion,
  };
}
