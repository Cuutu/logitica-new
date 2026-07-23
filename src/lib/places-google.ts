const BASE = "https://maps.googleapis.com/maps/api/place";

function apiKey() {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!key) throw new Error("GOOGLE_MAPS_API_KEY no configurada");
  return key;
}

export type PlaceSuggestion = {
  placeId: string;
  label: string;
};

export async function fetchPlaceSuggestions(
  input: string,
): Promise<PlaceSuggestion[]> {
  const q = input.trim();
  if (q.length < 3) return [];

  const url = new URL(`${BASE}/autocomplete/json`);
  url.searchParams.set("input", q);
  url.searchParams.set("key", apiKey());
  url.searchParams.set("components", "country:ar");
  url.searchParams.set("language", "es");
  // geocode = calles + puntos; mejor para AR que solo "address"
  url.searchParams.set("types", "geocode");

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    status: string;
    predictions?: { place_id: string; description: string }[];
  };

  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") return [];

  return (data.predictions ?? []).map((p) => ({
    placeId: p.place_id,
    label: p.description,
  }));
}

export async function fetchPlaceDetails(placeId: string): Promise<{
  address: string;
  lat: number;
  lng: number;
} | null> {
  const url = new URL(`${BASE}/details/json`);
  url.searchParams.set("place_id", placeId);
  url.searchParams.set("key", apiKey());
  url.searchParams.set("fields", "formatted_address,geometry");
  url.searchParams.set("language", "es");

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    status: string;
    result?: {
      formatted_address: string;
      geometry: { location: { lat: number; lng: number } };
    };
  };

  if (data.status !== "OK" || !data.result) return null;

  const { lat, lng } = data.result.geometry.location;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    address: data.result.formatted_address,
    lat,
    lng,
  };
}

export function isPlacesConfigured() {
  return Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());
}
