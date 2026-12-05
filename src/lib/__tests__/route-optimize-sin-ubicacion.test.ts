import { describe, expect, it } from "vitest";
import {
  avisoParadasSinUbicacion,
  optimizeRouteOrder,
  paradasSinUbicacion,
  resumirNombres,
} from "@/lib/route-optimize";

describe("paradas sin ubicación al optimizar", () => {
  const envios = [
    { id: "a", destinatario: "Ana", direccion: "Calle 1" },
    { id: "b", destinatario: "Beto", direccion: "Calle 2" },
    { id: "c", destinatario: "Caro", direccion: "Calle 3" },
  ];

  it("las paradas sin coords quedan al final y se informan", () => {
    const r = optimizeRouteOrder({
      orderedIds: ["b", "a", "c"],
      stops: [
        { id: "a", lat: -34.6, lng: -58.4 },
        { id: "c", lat: -34.61, lng: -58.41 },
      ],
    });
    expect(r.orderedIds.at(-1)).toBe("b");
    expect(paradasSinUbicacion(r.skippedIds, envios)).toEqual([
      { id: "b", destinatario: "Beto", direccion: "Calle 2" },
    ]);
  });

  it("resumirNombres", () => {
    expect(resumirNombres([])).toBe("");
    expect(resumirNombres(["Ana"])).toBe("Ana");
    expect(resumirNombres(["Ana", "Beto"])).toBe("Ana y Beto");
    expect(resumirNombres(["A", "B", "C", "D", "E"])).toBe("A, B, C y 2 más");
  });

  it("aviso", () => {
    expect(avisoParadasSinUbicacion([])).toBeNull();
    expect(avisoParadasSinUbicacion([{ destinatario: "Ana" }])?.titulo).toBe(
      "1 parada sin ubicación quedó al final",
    );
    expect(
      avisoParadasSinUbicacion([{ destinatario: "Ana" }, { destinatario: "Beto" }])
        ?.detalle,
    ).toContain("Ana y Beto");
  });
});
