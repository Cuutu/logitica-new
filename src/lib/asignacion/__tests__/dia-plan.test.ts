import { describe, expect, it } from "vitest";
import {
  diaPlanDeFecha,
  diaPlanEtiqueta,
  diaPlanFrase,
  esFechaFutura,
  fechaKeyDePlan,
  hrefConDia,
  parseDiaPlan,
  sinRutasFuturas,
} from "@/lib/asignacion/dia-plan";
import {
  choferesConRutaDia,
  resumirChoferesDia,
  type RutaDiaInput,
} from "@/lib/asignacion/choferes-dia-resumen";

// Viernes 4/12/2026 23:30 en Argentina (= sábado 02:30 UTC).
const NOCHE_AR = new Date("2026-12-05T02:30:00Z");

describe("parseDiaPlan", () => {
  it("default hoy; manana/mañana → manana", () => {
    expect(parseDiaPlan(undefined)).toBe("hoy");
    expect(parseDiaPlan("")).toBe("hoy");
    expect(parseDiaPlan("cualquiera")).toBe("hoy");
    expect(parseDiaPlan("manana")).toBe("manana");
    expect(parseDiaPlan("Mañana")).toBe("manana");
    expect(parseDiaPlan(["manana", "hoy"])).toBe("manana");
  });
});

describe("fechas AR", () => {
  it("a las 23:30 AR, mañana es el día siguiente en AR (no en UTC)", () => {
    expect(fechaKeyDePlan("hoy", NOCHE_AR)).toBe("2026-12-04");
    expect(fechaKeyDePlan("manana", NOCHE_AR)).toBe("2026-12-05");
  });

  it("etiquetas", () => {
    expect(diaPlanEtiqueta("hoy", NOCHE_AR)).toBe("Hoy");
    expect(diaPlanEtiqueta("manana", NOCHE_AR)).toBe("Mañana (sáb 5/12)");
    expect(diaPlanFrase("manana", NOCHE_AR)).toBe("mañana (sáb 5/12)");
  });

  it("diaPlanDeFecha reconoce rutas de hoy y de mañana", () => {
    expect(diaPlanDeFecha(new Date("2026-12-04T15:00:00Z"), NOCHE_AR)).toBe(
      "hoy",
    );
    expect(
      diaPlanDeFecha(new Date("2026-12-05T12:00:00-03:00"), NOCHE_AR),
    ).toBe("manana");
    expect(
      diaPlanDeFecha(new Date("2026-12-01T12:00:00-03:00"), NOCHE_AR),
    ).toBeNull();
  });
});

describe("hrefConDia", () => {
  it("hoy no agrega parámetro; mañana sí, conservando otros", () => {
    expect(hrefConDia("/admin/rutas", "hoy")).toBe("/admin/rutas");
    expect(hrefConDia("/admin/rutas", "manana")).toBe(
      "/admin/rutas?dia=manana",
    );
    expect(hrefConDia("/admin/rutas", "manana", { mapa: "1", x: "" })).toBe(
      "/admin/rutas?mapa=1&dia=manana",
    );
  });
});

describe("rutas atrasadas: nunca fechas futuras", () => {
  it("filtra la ruta de mañana y deja las de hoy y anteriores", () => {
    const rutas = [
      { id: "ayer", fecha: new Date("2026-12-03T15:00:00Z") },
      { id: "hoy", fecha: new Date("2026-12-04T15:00:00Z") },
      { id: "manana", fecha: new Date("2026-12-05T15:00:00Z") },
    ];
    expect(sinRutasFuturas(rutas, NOCHE_AR).map((r) => r.id)).toEqual([
      "ayer",
      "hoy",
    ]);
    expect(esFechaFutura(rutas[2]!.fecha, NOCHE_AR)).toBe(true);
    expect(esFechaFutura(rutas[1]!.fecha, NOCHE_AR)).toBe(false);
  });
});

function ruta(partial: Partial<RutaDiaInput> & { id: string; choferId: string }): RutaDiaInput {
  return {
    estado: "PLANIFICADA",
    startedAt: null,
    chofer: { nombre: partial.choferId.toUpperCase(), telefono: "" },
    envios: [],
    ...partial,
  };
}

function envio(id: string, estado: RutaDiaInput["envios"][number]["estado"]) {
  return { id, destinatario: id, direccion: "", telefono: null, estado, orden: 1 };
}

describe("resumen de choferes por día", () => {
  it("agrupa rutas por chofer y calcula progreso", () => {
    const res = resumirChoferesDia([
      ruta({ id: "r1", choferId: "ana", envios: [envio("a", "ASIGNADO")] }),
      ruta({
        id: "r2",
        choferId: "ana",
        envios: [envio("b", "ENTREGADO"), envio("c", "ASIGNADO")],
      }),
      ruta({ id: "r3", choferId: "beto", envios: [] }),
    ]);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      choferId: "ana",
      total: 3,
      entregados: 1,
      pendientes: 2,
      progress: 33,
      enCurso: true,
    });
    expect(res[0]!.rutas.map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("ruta planificada sin salir no está en curso", () => {
    const res = resumirChoferesDia([
      ruta({ id: "r1", choferId: "ana", envios: [envio("a", "ASIGNADO")] }),
    ]);
    expect(res[0]!.enCurso).toBe(false);
  });

  it("incluye choferes activos sin ruta al final", () => {
    const conRuta = resumirChoferesDia([
      ruta({ id: "r1", choferId: "beto", envios: [envio("a", "ASIGNADO")] }),
    ]);
    const lista = choferesConRutaDia(
      [
        { id: "ana", nombre: "Ana", telefono: "" },
        { id: "beto", nombre: "BETO", telefono: "" },
      ],
      conRuta,
    );
    expect(lista.map((c) => [c.choferId, c.sinRuta, c.primaryRutaId])).toEqual([
      ["beto", false, "r1"],
      ["ana", true, null],
    ]);
  });
});
