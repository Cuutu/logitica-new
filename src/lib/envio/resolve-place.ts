import { geocodeAddress } from "@/lib/geocoding";
import {
  enrichDireccionWithGeo,
  geocodeVariants,
  googleGeocodeDetailed,
  googleReverseGeocodeDetailed,
  isGoogleGeocodingConfigured,
  type GoogleGeocodeDetailed,
} from "@/lib/geocoding-google";
import { nominatimReverseGeocode } from "@/lib/geocoding-queue";
import { resolvePlaceWithAi } from "@/lib/vision-extract";
import { haversineKm } from "@/lib/route-optimize";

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

/** Reverse geocode gana: el GPS miente menos que el barrio del Excel. */
function preferGeoPlace(
  current: { barrio: string | null; localidad: string | null },
  geo: { barrio?: string | null; localidad?: string | null },
) {
  return {
    barrio: geo.barrio?.trim() || current.barrio?.trim() || null,
    localidad: geo.localidad?.trim() || current.localidad?.trim() || null,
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

function rebuildDireccion(
  original: string,
  place: { barrio: string | null; localidad: string | null },
): string {
  const street = original.split(",")[0]?.trim() || original.trim();
  const bits = [street];
  if (place.barrio && !street.toLowerCase().includes(place.barrio.toLowerCase())) {
    bits.push(place.barrio);
  }
  if (
    place.localidad &&
    !bits.some((b) => b.toLowerCase() === place.localidad!.toLowerCase())
  ) {
    bits.push(place.localidad);
  }
  return bits.join(", ");
}

function samePlace(
  a: string | null | undefined,
  b: string | null | undefined,
) {
  if (!a || !b) return false;
  return normalize(a) === normalize(b);
}

export function hasResolvablePlace(input: {
  direccion: string;
  barrio?: string | null;
  localidad?: string | null;
}): boolean {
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

  const parts = direccion
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const fallback = parts[1];
  if (fallback && !isGenericPlace(fallback) && !isPostalCode(fallback)) {
    return { barrio: null, localidad: fallback };
  }

  return place;
}

async function reversePlace(lat: number, lng: number): Promise<{
  barrio: string | null;
  localidad: string | null;
} | null> {
  if (isGoogleGeocodingConfigured()) {
    const google = await googleReverseGeocodeDetailed(lat, lng);
    if (google) {
      const fromGeo = fromGoogleDetailed(google);
      if (fromGeo.barrio || fromGeo.localidad) {
        return { barrio: fromGeo.barrio, localidad: fromGeo.localidad };
      }
    }
  }

  const nom = await nominatimReverseGeocode(lat, lng);
  if (!nom) return null;
  return { barrio: nom.barrio, localidad: nom.localidad };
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
      // Coords del geocoder; barrio se confirma con reverse más abajo
      lat = lat ?? fromGeo.lat;
      lng = lng ?? fromGeo.lng;
      place = mergePlace(place, {
        barrio: fromGeo.barrio,
        localidad: fromGeo.localidad,
      });

      if (!hasResolvablePlace({ ...place, direccion })) {
        direccion = enrichDireccionWithGeo(direccion, detailed);
        place = mergePlace(place, parsePlaceFromDireccion(direccion));
      }
    }
  }

  // Siempre geocode calle-first: si el punto guardado quedó lejos (barrio mal
  // en el Excel), lo reemplazamos. Si ya estaba bien, queda ≈ igual.
  {
    const fresh = await geocodeAddress(direccion);
    if (fresh) {
      const far =
        lat == null ||
        lng == null ||
        haversineKm({ lat, lng }, fresh) > 1.5;
      if (far) {
        lat = fresh.lat;
        lng = fresh.lng;
      }
    }
  }

  // GPS manda sobre barrio declarado en el Excel
  if (lat != null && lng != null) {
    try {
      const reversed = await reversePlace(lat, lng);
      if (reversed && (reversed.barrio || reversed.localidad)) {
        const claimed = place.barrio;
        place = preferGeoPlace(place, reversed);
        if (
          reversed.barrio &&
          (!claimed || !samePlace(reversed.barrio, claimed))
        ) {
          direccion = rebuildDireccion(direccion, place);
        }
      }
    } catch (e) {
      console.error("[resolveEnvioPlace] reverse falló", e);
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
