export {
  geocodeAddressQueued as geocodeAddress,
  geocodeDelay,
} from "@/lib/geocoding-queue";

import { geocodeAddressQueued } from "@/lib/geocoding-queue";

/** Geocode rápido para imports / asignación (sin snap OSRM). */
export function geocodeAddressFast(direccion: string) {
  return geocodeAddressQueued(direccion, 2, { snapToStreet: false });
}
