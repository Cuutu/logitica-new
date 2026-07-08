type GoogleGeocodeResponse = {
  status: string;
  results?: {
    geometry: { location: { lat: number; lng: number } };
    formatted_address: string;
    types: string[];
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

  const variants = new Set<string>();
  variants.add(base);
  if (simplified && simplified !== base) variants.add(simplified);

  // Calle + barrio + ciudad (primeras 4 partes útiles)
  if (parts.length >= 3) {
    variants.add(parts.slice(0, 4).join(", ") + ", Argentina");
  }

  if (!base.toLowerCase().includes("argentina")) {
    variants.add(`${base}, Argentina`);
  }

  return [...variants].filter(Boolean);
}

export async function googleGeocodeSearch(
  direccion: string,
): Promise<{ lat: number; lng: number } | null> {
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

  return { lat, lng };
}

export function isGoogleGeocodingConfigured() {
  return Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());
}
