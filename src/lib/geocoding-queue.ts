import { resolveDeliveryCoords } from "@/lib/routing/delivery-coords";
import {
  geocodeVariants,
  googleGeocodeSearch,
  isGoogleGeocodingConfigured,
} from "@/lib/geocoding-google";

const USER_AGENT = "tukit.app/1.0 (logistica)";
const MIN_INTERVAL_MS = 1100;

let lastRequestAt = 0;
let chain: Promise<unknown> = Promise.resolve();

function waitForSlot() {
  const now = Date.now();
  const wait = Math.max(0, MIN_INTERVAL_MS - (now - lastRequestAt));
  return new Promise((r) => setTimeout(r, wait));
}

type NominatimResult = {
  lat: string;
  lon: string;
  class: string;
  type: string;
  addresstype?: string;
  display_name: string;
};

const HIGHWAY_TYPES = new Set([
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
]);

function isNominatimHighway(r: NominatimResult): boolean {
  return r.class === "highway" && HIGHWAY_TYPES.has(r.type);
}

function scoreNominatim(r: NominatimResult): number {
  if (r.class === "building" || r.type === "house") return 100;
  if (r.addresstype === "house" || r.addresstype === "building") return 90;
  if (r.class === "place" && r.type === "house") return 85;
  if (r.class === "highway" && r.type === "residential") return 30;
  if (isNominatimHighway(r)) return -100;
  return 10;
}

function pickBestNominatim(results: NominatimResult[]): NominatimResult | null {
  if (!results.length) return null;
  const ranked = [...results].sort(
    (a, b) => scoreNominatim(b) - scoreNominatim(a),
  );
  const best = ranked[0];
  if (best && isNominatimHighway(best)) return ranked[1] ?? null;
  return best;
}

async function nominatimSearch(
  direccion: string,
): Promise<{ lat: number; lng: number } | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", `${direccion.trim()}, Argentina`);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "5");
  url.searchParams.set("countrycodes", "ar");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("layer", "address");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": USER_AGENT },
    cache: "no-store",
  });

  if (!res.ok) return null;

  const data = (await res.json()) as NominatimResult[];
  const best = pickBestNominatim(data);
  if (!best) return null;

  return {
    lat: parseFloat(best.lat),
    lng: parseFloat(best.lon),
  };
}

type NominatimAddress = {
  suburb?: string;
  neighbourhood?: string;
  city_district?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  state?: string;
  state_district?: string;
};

export type ReverseGeocodePlace = {
  lat: number;
  lng: number;
  barrio: string | null;
  localidad: string | null;
  formattedAddress: string;
};

function placeFromNominatimAddress(
  address: NominatimAddress | undefined,
  displayName: string,
  lat: number,
  lng: number,
): ReverseGeocodePlace {
  const barrio =
    address?.suburb?.trim() ||
    address?.neighbourhood?.trim() ||
    address?.city_district?.trim() ||
    address?.quarter?.trim() ||
    null;

  let localidad =
    address?.city?.trim() ||
    address?.town?.trim() ||
    address?.village?.trim() ||
    null;

  if (
    /ciudad autonoma|caba|capital federal/i.test(displayName) ||
    /ciudad autonoma|caba/i.test(address?.state ?? "")
  ) {
    localidad = "CABA";
  }

  return {
    lat,
    lng,
    barrio,
    localidad,
    formattedAddress: displayName,
  };
}

/** Reverse geocode Nominatim — barrio real del punto GPS. */
export async function nominatimReverseGeocode(
  lat: number,
  lng: number,
): Promise<ReverseGeocodePlace | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "18");

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": USER_AGENT },
    cache: "no-store",
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    display_name?: string;
    address?: NominatimAddress;
    lat?: string;
    lon?: string;
  };
  if (!data.display_name) return null;

  return placeFromNominatimAddress(
    data.address,
    data.display_name,
    lat,
    lng,
  );
}

async function geocodeWithVariants(
  direccion: string,
): Promise<{ lat: number; lng: number } | null> {
  const variants = geocodeVariants(direccion);

  if (isGoogleGeocodingConfigured()) {
    for (const variant of variants) {
      const google = await googleGeocodeSearch(variant);
      if (google) return google;
    }
  }

  for (let i = 0; i < variants.length; i++) {
    const result = await nominatimSearch(variants[i]!);
    if (result) return result;
    if (i < variants.length - 1) {
      await new Promise((r) => setTimeout(r, MIN_INTERVAL_MS));
    }
  }

  return null;
}

export function geocodeAddressQueued(
  direccion: string,
  retries = 2,
  opts?: { snapToStreet?: boolean },
): Promise<{ lat: number; lng: number } | null> {
  if (!direccion.trim()) return Promise.resolve(null);
  const snapToStreet = opts?.snapToStreet !== false;

  const task = chain.then(async () => {
    await waitForSlot();
    lastRequestAt = Date.now();

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const result = await geocodeWithVariants(direccion);
        if (!result) continue;
        if (!snapToStreet) return result;
        // OSRM snap es best-effort: si falla, igual guardamos el geocode
        try {
          return await resolveDeliveryCoords(result.lat, result.lng);
        } catch (e) {
          console.warn("[geocode] OSRM snap falló, uso coords crudas", e);
          return result;
        }
      } catch {
        if (attempt === retries) return null;
      }
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
    return null;
  });

  chain = task.catch(() => undefined);
  return task;
}

export function geocodeDelay(ms = MIN_INTERVAL_MS) {
  return new Promise((r) => setTimeout(r, ms));
}

export { isGoogleGeocodingConfigured } from "@/lib/geocoding-google";
