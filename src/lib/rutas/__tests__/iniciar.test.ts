import { describe, expect, it } from "vitest";
import { isRutaIniciada } from "@/lib/rutas/iniciar";

describe("isRutaIniciada", () => {
  it("true si startedAt", () => {
    expect(
      isRutaIniciada({ startedAt: new Date() }, [{ estado: "ASIGNADO" }]),
    ).toBe(true);
  });

  it("true si hay EN_CAMINO", () => {
    expect(
      isRutaIniciada({ startedAt: null }, [
        { estado: "ASIGNADO" },
        { estado: "EN_CAMINO" },
      ]),
    ).toBe(true);
  });

  it("true si hay entregados", () => {
    expect(
      isRutaIniciada({ startedAt: null }, [{ estado: "ENTREGADO" }]),
    ).toBe(true);
  });

  it("false si solo ASIGNADO sin startedAt", () => {
    expect(
      isRutaIniciada({ startedAt: null }, [
        { estado: "ASIGNADO" },
        { estado: "ASIGNADO" },
      ]),
    ).toBe(false);
  });
});
