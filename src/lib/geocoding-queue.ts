import { resolveDeliveryCoords } from "@/lib/routing/delivery-coords";
import {
  geocodeVariants,
  googleGeocodeSearch,
  isGoogleGeocodingConfigured,
} from "@/lib/geocoding-google";

const USER_AGENT = "Reparto-MVP/1.0 (logistica ultima milla)";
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
): Promise<{ lat: number; lng: number } | null> {
  if (!direccion.trim()) return Promise.resolve(null);

  const task = chain.then(async () => {
    await waitForSlot();
    lastRequestAt = Date.now();

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const result = await geocodeWithVariants(direccion);
        if (!result) continue;
        return resolveDeliveryCoords(result.lat, result.lng);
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
