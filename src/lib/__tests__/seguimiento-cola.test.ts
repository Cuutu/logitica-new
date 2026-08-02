import { describe, expect, it } from "vitest";
import { enviosAntesEnRuta } from "@/lib/seguimiento-mapa";

describe("enviosAntesEnRuta", () => {
  const siblings = [
    { id: "a", estado: "ENTREGADO" as const, orden: 1 },
    { id: "b", estado: "EN_CAMINO" as const, orden: 2 },
    { id: "c", estado: "ASIGNADO" as const, orden: 3 },
    { id: "d", estado: "ASIGNADO" as const, orden: 4 },
  ];

  it("cuenta pendientes antes del envío", () => {
    expect(enviosAntesEnRuta("d", siblings)).toEqual({
      enviosAntes: 2,
      totalPendientes: 3,
    });
  });

  it("cero cuando es el próximo", () => {
    expect(enviosAntesEnRuta("b", siblings)).toEqual({
      enviosAntes: 0,
      totalPendientes: 3,
    });
  });

  it("null si ya terminó", () => {
    expect(enviosAntesEnRuta("a", siblings)).toBeNull();
  });
});
