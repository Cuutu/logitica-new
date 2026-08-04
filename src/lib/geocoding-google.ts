type GoogleGeocodeResponse = {
  status: string;
  results?: {
    geometry: { location: { lat: number; lng: number } };
    formatted_address: string;
    types: string[];
    address_components?: {
      long_name: string;
      short_name: string;
      types: string[];
    }[];
  }[];
};

/** Quita piso/depto que confunden geocoders */
export function simplifyAddressForGeocoding(direccion: string): string {
  let s = direccion.trim();
  s = s.replace(/\b\d+\s*depto\.?\s*[\w\d]+/gi, "");
  s = s.replace(/\bdepto\.?\s*[\w\d]+/gi, "");
  s = s.replace(/\bpiso\s*\d+/gi, "");
  s = s.replace(/\bdto\.?\s*[\w\d]+/gi, "");
  s = s.replace(/\s{2,}/g, " ");
  s = s.replace(/,\s*,/g, ",");
  return s.replace(/,\s*$/, "").trim();
}

export function geocodeVariants(direccion: string): string[] {
  const base = direccion.trim();
  const simplified = simplifyAddressForGeocoding(base);
  const parts = base.split(",").map((p) => p.trim()).filter(Boolean);
  const street = parts[0];
  const cp = extractPostalCode(base);
  const hasCaba = /\bcaba\b|capital federal|ciudad autonoma/i.test(base);

  const variants: string[] = [];
  const add = (v?: string) => {
    const t = v?.trim();
    if (t && !variants.includes(t)) variants.push(t);
  };

  // Calle + ciudad PRIMERO (sin barrio declarado).
  // Barrio mal cargado en Excel sesga Nominatim/Google y a veces no matchea.
  if (street && hasCaba) {
    add(`${street}, CABA, Argentina`);
    add(`${street}, Ciudad Autónoma de Buenos Aires, Argentina`);
  }
  if (street && cp) {
    add(`${street}, ${cp}, Argentina`);
    add(`${street}, CP ${cp}, Argentina`);
    if (hasCaba) add(`${street}, ${cp}, CABA, Argentina`);
    add(`${street}, ${cp}, Buenos Aires, Argentina`);
  }
  if (street && parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (last && !/^argentina$/i.test(last)) {
      add(`${street}, ${last}`);
      add(`${street}, ${last}, Argentina`);
    }
  }

  // Dirección completa (por si el barrio declarado sí era correcto)
  add(base);
  if (simplified && simplified !== base) add(simplified);
  if (parts.length >= 3) {
    add(`${parts.slice(0, 4).join(", ")}, Argentina`);
  }
  if (!base.toLowerCase().includes("argentina")) {
    add(`${base}, Argentina`);
  }

  return variants;
}

export function extractPostalCode(direccion: string): string | null {
  const matches = [...direccion.matchAll(/\b(\d{4})\b/g)];
  return matches.length ? matches[matches.length - 1][1] : null;
}

export async function googleGeocodeSearch(
  direccion: string,
): Promise<{ lat: number; lng: number } | null> {
  const detailed = await googleGeocodeDetailed(direccion);
  if (!detailed) return null;
  return { lat: detailed.lat, lng: detailed.lng };
}

export type GoogleGeocodeDetailed = {
  lat: number;
  lng: number;
  formattedAddress: string;
  barrio: string | null;
  localidad: string | null;
  partido: string | null;
  provincia: string | null;
};

function pickComponent(
  components: NonNullable<
    NonNullable<GoogleGeocodeResponse["results"]>[0]["address_components"]
  >,
  types: string[],
): string | null {
  for (const t of types) {
    const hit = components.find((c) => c.types.includes(t));
    if (hit?.long_name) return hit.long_name;
  }
  return null;
}

/** Geocode con componentes (barrio / localidad) para enriquecer direcciones. */
export async function googleGeocodeDetailed(
  direccion: string,
): Promise<GoogleGeocodeDetailed | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", direccion);
  url.searchParams.set("key", key);
  url.searchParams.set("region", "ar");
  url.searchParams.set("components", "country:AR");
  url.searchParams.set("language", "es");

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) return null;

  const data = (await res.json()) as GoogleGeocodeResponse;
  if (data.status !== "OK" || !data.results?.length) return null;

  const best =
    data.results.find((r) =>
      r.types.some((t) =>
        ["street_address", "premise", "subpremise", "route"].includes(t),
      ),
    ) ?? data.results[0];

  const { lat, lng } = best.geometry.location;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const comps = best.address_components ?? [];
  return {
    lat,
    lng,
    formattedAddress: best.formatted_address ?? "",
    barrio: pickComponent(comps, [
      "neighborhood",
      "sublocality_level_1",
      "sublocality",
    ]),
    localidad: pickComponent(comps, ["locality"]),
    partido: pickComponent(comps, ["administrative_area_level_2"]),
    provincia: pickComponent(comps, ["administrative_area_level_1"]),
  };
}

/** ¿La dirección ya trae barrio / localidad / CABA / partido? */
export function addressLooksComplete(direccion: string): boolean {
  const d = direccion.trim();
  if (!d) return false;
  const parts = d.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) return true;
  const lower = d
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  if (/\bcaba\b|\bcapital federal\b|\bciudad autonoma\b/.test(lower)) {
    return parts.length >= 2;
  }
  return false;
}

/**
 * Arma dirección enriquecida: conserva calle/nro original + barrio/localidad de Google.
 * No reemplaza la calle por formatted_address completo (evita inventar).
 */
export function enrichDireccionWithGeo(
  original: string,
  geo: GoogleGeocodeDetailed,
): string {
  const street = original.split(",")[0]?.trim() || original.trim();
  const bits: string[] = [street];

  const barrio = geo.barrio?.trim();
  const localidad = geo.localidad?.trim();
  const partido = geo.partido?.trim();
  const provincia = geo.provincia?.trim();

  const lowerStreet = street.toLowerCase();

  if (barrio && !lowerStreet.includes(barrio.toLowerCase())) {
    bits.push(barrio);
  }

  const place = localidad || partido;
  if (
    place &&
    !bits.some((b) => b.toLowerCase() === place.toLowerCase()) &&
    !lowerStreet.includes(place.toLowerCase())
  ) {
    bits.push(place);
  }

  if (
    provincia &&
    !/ciudad autonoma|caba/i.test(provincia) &&
    !bits.some((b) => b.toLowerCase() === provincia.toLowerCase())
  ) {
    // CABA suele venir como localidad; no duplicar
  } else if (
    /ciudad autonoma|buenos aires/i.test(provincia ?? "") &&
    localidad &&
    !/caba|capital/i.test(localidad) &&
    !bits.some((b) => /caba|capital federal/i.test(b))
  ) {
    // ok
  }

  if (
    (/ciudad autonoma de buenos aires|caba/i.test(geo.formattedAddress) ||
      /ciudad autonoma/i.test(provincia ?? "")) &&
    !bits.some((b) => /caba|capital federal/i.test(b))
  ) {
    bits.push("CABA");
  }

  return bits.join(", ");
}

export function isGoogleGeocodingConfigured() {
  return Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());
}

/** Labels de reverse geocode para match de cordón. */
export async function googleReverseGeocodeLabels(
  lat: number,
  lng: number,
): Promise<string[]> {
  const detailed = await googleReverseGeocodeDetailed(lat, lng);
  if (!detailed) return [];

  const labels = new Set<string>();
  if (detailed.formattedAddress) labels.add(detailed.formattedAddress);
  for (const value of [
    detailed.barrio,
    detailed.localidad,
    detailed.partido,
    detailed.provincia,
  ]) {
    if (value) labels.add(value);
  }
  return [...labels].filter(Boolean);
}

/** Reverse geocode con barrio / localidad para enriquecer envíos. */
export async function googleReverseGeocodeDetailed(
  lat: number,
  lng: number,
): Promise<GoogleGeocodeDetailed | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat},${lng}`);
  url.searchParams.set("key", key);
  url.searchParams.set("language", "es");

  try {
    const res = await fetch(url.toString(), { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as GoogleGeocodeResponse;
    if (data.status !== "OK" || !data.results?.length) return null;

    const best = data.results[0];
    const { lat: rLat, lng: rLng } = best.geometry.location;
    if (!Number.isFinite(rLat) || !Number.isFinite(rLng)) return null;

    const comps = best.address_components ?? [];
    return {
      lat: rLat,
      lng: rLng,
      formattedAddress: best.formatted_address ?? "",
      barrio: pickComponent(comps, [
        "neighborhood",
        "sublocality_level_1",
        "sublocality",
      ]),
      localidad: pickComponent(comps, ["locality"]),
      partido: pickComponent(comps, ["administrative_area_level_2"]),
      provincia: pickComponent(comps, ["administrative_area_level_1"]),
    };
  } catch {
    return null;
  }
}
