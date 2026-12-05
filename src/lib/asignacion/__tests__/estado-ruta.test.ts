import { describe, expect, it } from "vitest";
import {
  accionesRuta,
  estadoRutaLabel,
  estadoRutaReal,
  estadoRutasChofer,
} from "@/lib/asignacion/estado-ruta";

describe("estadoRutaReal / estadoRutaLabel", () => {
  it("muestra Planificada para PLANIFICADA (no Finalizada)", () => {
    expect(estadoRutaLabel(estadoRutaReal({ estado: "PLANIFICADA" }))).toBe(
      "Planificada",
    );
    expect(estadoRutaLabel("EN_CURSO")).toBe("En curso");
    expect(estadoRutaLabel("FINALIZADA")).toBe("Finalizada");
  });

  it("finishedAt manda sobre el enum", () => {
    expect(
      estadoRutaReal({ estado: "EN_CURSO", finishedAt: new Date() }),
    ).toBe("FINALIZADA");
    expect(estadoRutaReal({ estado: "EN_CURSO", finishedAt: null })).toBe(
      "EN_CURSO",
    );
  });
});

describe("estadoRutasChofer", () => {
  it("sin rutas → null", () => {
    expect(estadoRutasChofer({ enCurso: false, rutas: [] })).toBeNull();
  });

  it("ruta planificada sin salir → PLANIFICADA", () => {
    expect(
      estadoRutasChofer({ enCurso: false, rutas: [{ estado: "PLANIFICADA" }] }),
    ).toBe("PLANIFICADA");
  });

  it("alguna ruta salió → EN_CURSO", () => {
    expect(
      estadoRutasChofer({ enCurso: true, rutas: [{ estado: "PLANIFICADA" }] }),
    ).toBe("EN_CURSO");
    expect(
      estadoRutasChofer({
        enCurso: false,
        rutas: [{ estado: "PLANIFICADA" }, { estado: "EN_CURSO" }],
      }),
    ).toBe("EN_CURSO");
  });

  it("todas finalizadas → FINALIZADA", () => {
    expect(
      estadoRutasChofer({
        enCurso: false,
        rutas: [{ estado: "FINALIZADA" }, { estado: "FINALIZADA" }],
      }),
    ).toBe("FINALIZADA");
  });
});

describe("accionesRuta", () => {
  it("PLANIFICADA: editar y optimizar, no finalizar", () => {
    expect(accionesRuta("PLANIFICADA")).toEqual({
      editar: true,
      optimizar: true,
      finalizar: false,
    });
  });

  it("EN_CURSO: todo", () => {
    expect(accionesRuta("EN_CURSO")).toEqual({
      editar: true,
      optimizar: true,
      finalizar: true,
    });
  });

  it("FINALIZADA: nada", () => {
    expect(accionesRuta("FINALIZADA")).toEqual({
      editar: false,
      optimizar: false,
      finalizar: false,
    });
  });
});
