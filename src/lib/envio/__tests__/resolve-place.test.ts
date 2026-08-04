import { describe, expect, it } from "vitest";
import {
  ensureMinimumPlace,
  parsePlaceFromDireccion,
} from "@/lib/envio/resolve-place";
import { extractPostalCode, geocodeVariants } from "@/lib/geocoding-google";
import { envioBarrioLabel } from "@/lib/envio/barrio";

describe("parsePlaceFromDireccion", () => {
  it("extrae barrio y localidad", () => {
    expect(
      parsePlaceFromDireccion("Av Corrientes 1234, Palermo, CABA, Argentina"),
    ).toEqual({ barrio: "Palermo", localidad: "CABA" });
  });

  it("usa CABA como localidad", () => {
    expect(parsePlaceFromDireccion("Calle Falsa 123, CABA, 1425")).toEqual({
      barrio: null,
      localidad: "CABA",
    });
  });

  it("salta CP genérico", () => {
    expect(
      parsePlaceFromDireccion("Mitre 200, Martínez, 1640, San Isidro"),
    ).toEqual({ barrio: "Martínez", localidad: "San Isidro" });
  });
});

describe("ensureMinimumPlace", () => {
  it("usa parseo de dirección si falta todo", () => {
    expect(
      ensureMinimumPlace(
        { barrio: null, localidad: null },
        "Mitre 100, San Isidro, 1640, Argentina",
      ),
    ).toEqual({ barrio: "San Isidro", localidad: null });
  });
});

describe("extractPostalCode", () => {
  it("toma el último CP de 4 dígitos", () => {
    expect(extractPostalCode("Mitre 100, 1640, Argentina")).toBe("1640");
  });
});

describe("geocodeVariants", () => {
  it("agrega variantes con CP", () => {
    const variants = geocodeVariants("Mitre 100, 1640, San Isidro");
    expect(variants.some((v) => v.includes("Mitre 100, 1640"))).toBe(true);
    expect(variants.some((v) => v.includes("CP 1640"))).toBe(true);
  });

  it("prioriza calle+CABA antes que barrio declarado", () => {
    const variants = geocodeVariants(
      "Thompson 615, Villa Urquiza, CABA",
    );
    const streetFirst = variants.findIndex((v) =>
      /^Thompson 615,\s*CABA/i.test(v),
    );
    const withBarrio = variants.findIndex((v) =>
      /Villa Urquiza/i.test(v),
    );
    expect(streetFirst).toBeGreaterThanOrEqual(0);
    expect(withBarrio).toBeGreaterThanOrEqual(0);
    expect(streetFirst).toBeLessThan(withBarrio);
  });
});

describe("envioBarrioLabel", () => {
  it("prioriza barrio guardado", () => {
    expect(
      envioBarrioLabel("Calle 1", null, {
        barrio: "Palermo",
        localidad: "CABA",
      }),
    ).toBe("Palermo");
  });

  it("usa localidad si no hay barrio", () => {
    expect(
      envioBarrioLabel("Calle 1", null, {
        barrio: null,
        localidad: "San Isidro",
      }),
    ).toBe("San Isidro");
  });
});
