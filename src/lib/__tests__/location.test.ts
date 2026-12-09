import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MAP_CENTER } from "@/lib/constants";
import {
  getLocationForDelivery,
  getLocationSimulationStatus,
  getSimulatedCoords,
  isLocationSimulationEnabled,
} from "@/lib/location";

// Snapshot del entorno real (antes de cualquier stub) para el chequeo de config.
const REAL_ENV = {
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_LOCATION_SIMULATION: process.env.NEXT_PUBLIC_LOCATION_SIMULATION,
  NEXT_PUBLIC_ALLOW_PROD_SIMULATION: process.env.NEXT_PUBLIC_ALLOW_PROD_SIMULATION,
};

function stubProdSimulation(until = "2026-12-31") {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "true");
  vi.stubEnv("NEXT_PUBLIC_ALLOW_PROD_SIMULATION", "true");
  vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL", until);
}

const DIC_10 = new Date("2026-12-10T12:00:00-03:00");

function mockNavigatorGeolocation(lat = -34.9, lng = -57.95) {
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      _error?: PositionErrorCallback | null,
      _options?: PositionOptions,
    ) => {
      success({
        coords: { latitude: lat, longitude: lng, accuracy: 12 },
        timestamp: 1,
      } as GeolocationPosition);
    },
  );
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  return getCurrentPosition;
}

describe("location simulation", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "");
    vi.stubEnv("NEXT_PUBLIC_ALLOW_PROD_SIMULATION", "");
    vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION_UNTIL", "");
    vi.stubEnv("NEXT_PUBLIC_SIMULATED_LAT", "");
    vi.stubEnv("NEXT_PUBLIC_SIMULATED_LNG", "");
    vi.stubEnv("NEXT_PUBLIC_SIMULATED_ACCURACY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("isLocationSimulationEnabled", () => {
    it("activo por defecto en development", () => {
      vi.stubEnv("NODE_ENV", "development");
      expect(isLocationSimulationEnabled()).toBe(true);
    });

    it("se puede apagar en development con la bandera en false", () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "false");
      expect(isLocationSimulationEnabled()).toBe(false);
    });

    it("fuera de development solo con la bandera en true", () => {
      vi.stubEnv("NODE_ENV", "test");
      expect(isLocationSimulationEnabled()).toBe(false);
      vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "true");
      expect(isLocationSimulationEnabled()).toBe(true);
    });

    it("en production la bandera sola no alcanza", () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "true");
      expect(getLocationSimulationStatus(DIC_10)).toEqual({
        enabled: false,
        reason: "prod_not_allowed",
      });
    });

    it("en production exige fecha de vencimiento", () => {
      stubProdSimulation("");
      expect(getLocationSimulationStatus(DIC_10)).toEqual({
        enabled: false,
        reason: "prod_missing_until",
      });
      stubProdSimulation("31/12/2026");
      expect(isLocationSimulationEnabled(DIC_10)).toBe(false);
    });

    it("en production con bandera + permiso + fecha vigente se activa", () => {
      stubProdSimulation("2026-12-31");
      expect(isLocationSimulationEnabled(DIC_10)).toBe(true);
      // Último día inclusive, hora Argentina.
      expect(
        isLocationSimulationEnabled(new Date("2026-12-31T23:59:00-03:00")),
      ).toBe(true);
    });

    it("en production se apaga sola después de la fecha", () => {
      stubProdSimulation("2026-12-31");
      expect(
        getLocationSimulationStatus(new Date("2027-01-01T00:00:01-03:00")),
      ).toEqual({ enabled: false, reason: "expired" });
    });

    it("en production con la bandera en false no se activa aunque haya permiso", () => {
      stubProdSimulation("2026-12-31");
      vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "false");
      expect(isLocationSimulationEnabled(DIC_10)).toBe(false);
    });
  });

  describe("configuración del entorno actual", () => {
    // Falla si alguien prendió la simulación en el deploy de Production de
    // Vercel sin el permiso explícito: obliga a una decisión consciente.
    it("no hay simulación en Vercel Production sin NEXT_PUBLIC_ALLOW_PROD_SIMULATION", () => {
      const simulacionEnProd =
        REAL_ENV.VERCEL_ENV === "production" &&
        REAL_ENV.NEXT_PUBLIC_LOCATION_SIMULATION === "true";
      if (simulacionEnProd) {
        expect(
          REAL_ENV.NEXT_PUBLIC_ALLOW_PROD_SIMULATION,
          "Simulación de ubicación activa en Production sin NEXT_PUBLIC_ALLOW_PROD_SIMULATION=true",
        ).toBe("true");
      }
    });
  });

  describe("getSimulatedCoords", () => {
    it("prioriza la ubicación del pedido", () => {
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LAT", "-31.4");
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LNG", "-64.18");
      expect(getSimulatedCoords({ lat: -34.7, lng: -58.4 })).toEqual({
        lat: -34.7,
        lng: -58.4,
        accuracy: 5,
      });
    });

    it("usa las variables de entorno si el pedido no tiene coords", () => {
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LAT", "-31.4");
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LNG", "-64.18");
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_ACCURACY", "20");
      expect(getSimulatedCoords({ lat: null, lng: null })).toEqual({
        lat: -31.4,
        lng: -64.18,
        accuracy: 20,
      });
    });

    it("cae al centro default si no hay nada configurado", () => {
      expect(getSimulatedCoords()).toEqual({ ...DEFAULT_MAP_CENTER, accuracy: 5 });
    });
  });

  describe("getLocationForDelivery", () => {
    it("en development devuelve las coordenadas configuradas sin tocar el GPS", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LAT", "-34.55");
      vi.stubEnv("NEXT_PUBLIC_SIMULATED_LNG", "-58.45");
      const gps = mockNavigatorGeolocation();

      const pos = await getLocationForDelivery();

      expect(pos.coords.latitude).toBe(-34.55);
      expect(pos.coords.longitude).toBe(-58.45);
      expect(gps).not.toHaveBeenCalled();
    });

    it("en development usa la ubicación del pedido como target", async () => {
      vi.stubEnv("NODE_ENV", "development");
      mockNavigatorGeolocation();

      const pos = await getLocationForDelivery({ target: { lat: -34.61, lng: -58.37 } });

      expect(pos.coords.latitude).toBe(-34.61);
      expect(pos.coords.longitude).toBe(-58.37);
    });

    it("en production simulada devuelve las coordenadas del pedido", async () => {
      stubProdSimulation("2099-12-31");
      const gps = mockNavigatorGeolocation();

      const pos = await getLocationForDelivery({ target: { lat: -34.61, lng: -58.37 } });

      expect(pos.coords.latitude).toBe(-34.61);
      expect(pos.coords.longitude).toBe(-58.37);
      expect(gps).not.toHaveBeenCalled();
    });

    it("con la bandera ausente llama a la Geolocation API real", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const gps = mockNavigatorGeolocation(-34.9, -57.95);

      const pos = await getLocationForDelivery({
        target: { lat: -34.61, lng: -58.37 },
        positionOptions: { maximumAge: 60_000 },
      });

      expect(gps).toHaveBeenCalledOnce();
      expect(gps.mock.calls[0]![2]).toEqual({
        enableHighAccuracy: true,
        maximumAge: 60_000,
      });
      expect(pos.coords.latitude).toBe(-34.9);
      expect(pos.coords.longitude).toBe(-57.95);
    });

    it("respeta la bandera en false aunque sea development", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("NEXT_PUBLIC_LOCATION_SIMULATION", "false");
      const gps = mockNavigatorGeolocation();

      await getLocationForDelivery();

      expect(gps).toHaveBeenCalledOnce();
    });

    it("rechaza si no hay Geolocation API en modo real", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubGlobal("navigator", {});
      await expect(getLocationForDelivery()).rejects.toThrow("unsupported");
    });
  });
});
