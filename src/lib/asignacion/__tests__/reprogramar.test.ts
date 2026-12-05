import { describe, expect, it } from "vitest";
import {
  CHOFER_ANTERIOR,
  agruparReprogramacion,
  choferAnteriorDeEnvio,
  choferSugerido,
  etiquetaDiaCorta,
  fechaKeyParaDia,
  isDiaReprogramacion,
  noonDateKeyAr,
} from "@/lib/asignacion/reprogramar";
import { analizarSeleccion } from "@/lib/asignacion/seleccion-masiva";
import { dayRangeAr } from "@/lib/timezone-ar";

describe("fechas de reprogramación (AR)", () => {
  it("23:30 AR: hoy es el día AR y mañana el siguiente (no UTC)", () => {
    // 2026-12-04 23:30 AR = 2026-12-05 02:30 UTC
    const now = new Date("2026-12-05T02:30:00.000Z");
    expect(fechaKeyParaDia("hoy", now)).toBe("2026-12-04");
    expect(fechaKeyParaDia("manana", now)).toBe("2026-12-05");
  });

  it("00:30 AR ya es el día nuevo", () => {
    // 2026-12-05 00:30 AR = 03:30 UTC
    const now = new Date("2026-12-05T03:30:00.000Z");
    expect(fechaKeyParaDia("hoy", now)).toBe("2026-12-05");
    expect(fechaKeyParaDia("manana", now)).toBe("2026-12-06");
  });

  it("mañana cruza fin de mes y de año", () => {
    const now = new Date("2026-12-31T15:00:00.000Z");
    expect(fechaKeyParaDia("manana", now)).toBe("2027-01-01");
  });

  it("mediodía AR cae dentro del rango del mismo día AR", () => {
    const key = "2026-12-05";
    const noon = noonDateKeyAr(key);
    const range = dayRangeAr(key);
    expect(noon.toISOString()).toBe("2026-12-05T15:00:00.000Z");
    expect(noon >= range.gte && noon < range.lt).toBe(true);
  });

  it("etiqueta corta", () => {
    expect(etiquetaDiaCorta("2026-12-04")).toMatch(/4\/12$/);
  });

  it("valida día", () => {
    expect(isDiaReprogramacion("hoy")).toBe(true);
    expect(isDiaReprogramacion("manana")).toBe(true);
    expect(isDiaReprogramacion("pasado")).toBe(false);
  });
});

describe("chofer anterior", () => {
  it("FALLIDO conserva la ruta → su chofer", () => {
    expect(
      choferAnteriorDeEnvio({
        ruta: { choferId: "c1", chofer: { user: { nombre: "Juan" } } },
        rutaParadas: [{ ruta: { choferId: "c2" } }],
      }),
    ).toEqual({ id: "c1", nombre: "Juan" });
  });

  it("REPROGRAMADO sin ruta → última parada histórica", () => {
    expect(
      choferAnteriorDeEnvio({
        ruta: null,
        rutaParadas: [
          { ruta: { choferId: "c2", chofer: { user: { nombre: "Ana" } } } },
          { ruta: { choferId: "c1" } },
        ],
      }),
    ).toEqual({ id: "c2", nombre: "Ana" });
  });

  it("sin historial → null", () => {
    expect(choferAnteriorDeEnvio({ ruta: null, rutaParadas: [] })).toBeNull();
  });
});

describe("agruparReprogramacion", () => {
  const activos = new Set(["c1", "c2", "c3"]);
  const envios = [
    { id: "e1", choferAnteriorId: "c1" },
    { id: "e2", choferAnteriorId: "c2" },
    { id: "e3", choferAnteriorId: "c1" },
  ];

  it("chofer elegido → todos con él", () => {
    const r = agruparReprogramacion(envios, { choferId: "c3" }, activos);
    expect(r.ok && [...r.grupos.entries()]).toEqual([["c3", ["e1", "e2", "e3"]]]);
  });

  it("chofer inactivo → error", () => {
    const r = agruparReprogramacion(envios, { choferId: "cX" }, activos);
    expect(r.ok).toBe(false);
  });

  it("anterior → cada uno con su chofer", () => {
    const r = agruparReprogramacion(
      envios,
      { choferId: CHOFER_ANTERIOR },
      activos,
    );
    expect(r.ok && Object.fromEntries(r.grupos)).toEqual({
      c1: ["e1", "e3"],
      c2: ["e2"],
    });
  });

  it("anterior sin chofer (o inactivo) y sin fallback → error con ids", () => {
    const r = agruparReprogramacion(
      [
        { id: "e1", choferAnteriorId: "c1" },
        { id: "e2", choferAnteriorId: null },
        { id: "e3", choferAnteriorId: "inactivo" },
      ],
      { choferId: CHOFER_ANTERIOR },
      activos,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.sinChofer).toEqual(["e2", "e3"]);
  });

  it("anterior + fallback para los que no tienen", () => {
    const r = agruparReprogramacion(
      [
        { id: "e1", choferAnteriorId: "c1" },
        { id: "e2", choferAnteriorId: null },
      ],
      { choferId: CHOFER_ANTERIOR, fallbackChoferId: "c3" },
      activos,
    );
    expect(r.ok && Object.fromEntries(r.grupos)).toEqual({
      c1: ["e1"],
      c3: ["e2"],
    });
  });

  it("chofer sugerido", () => {
    expect(
      choferSugerido(
        [{ choferAnteriorId: "c1" }, { choferAnteriorId: "c1" }],
        activos,
      ),
    ).toBe("c1");
    expect(
      choferSugerido(
        [{ choferAnteriorId: "c1" }, { choferAnteriorId: "c2" }],
        activos,
      ),
    ).toBe(CHOFER_ANTERIOR);
    expect(
      choferSugerido(
        [{ choferAnteriorId: "c1" }, { choferAnteriorId: null }],
        activos,
      ),
    ).toBe(CHOFER_ANTERIOR);
    expect(choferSugerido([{ choferAnteriorId: null }], activos)).toBe("");
    expect(choferSugerido([{ choferAnteriorId: "inactivo" }], activos)).toBe("");
  });
});

describe("analizarSeleccion (acciones masivas)", () => {
  it("todos fallidos → reprogramar habilitado, asignar oculto", () => {
    const a = analizarSeleccion([
      { estado: "FALLIDO", tieneRuta: true },
      { estado: "FALLIDO", tieneRuta: true },
    ]);
    expect(a.reprogramar).toEqual({ visible: true, habilitada: true, motivo: null });
    expect(a.asignar.visible).toBe(false);
    expect(a.ayuda).toBeNull();
  });

  it("todos no asignados → asignar + auto", () => {
    const a = analizarSeleccion([{ estado: "PENDIENTE", tieneRuta: false }]);
    expect(a.asignar.habilitada).toBe(true);
    expect(a.asignar.modo).toBe("asignar");
    expect(a.auto).toBe(true);
    expect(a.reprogramar.visible).toBe(false);
  });

  it("reprogramados sin ruta → asignar y reprogramar", () => {
    const a = analizarSeleccion([{ estado: "REPROGRAMADO", tieneRuta: false }]);
    expect(a.asignar.habilitada).toBe(true);
    expect(a.reprogramar.habilitada).toBe(true);
  });

  it("todos asignados → reasignar", () => {
    const a = analizarSeleccion([{ estado: "ASIGNADO", tieneRuta: true }]);
    expect(a.asignar).toMatchObject({ habilitada: true, modo: "reasignar" });
  });

  it("mezcla incompatible → todo deshabilitado con explicación", () => {
    const a = analizarSeleccion([
      { estado: "PENDIENTE", tieneRuta: false },
      { estado: "PENDIENTE", tieneRuta: false },
      { estado: "FALLIDO", tieneRuta: true },
    ]);
    expect(a.resumen).toBe("2 No asignado · 1 Fallido");
    expect(a.asignar).toMatchObject({ visible: true, habilitada: false });
    expect(a.asignar.motivo).toContain("sacá 1 Fallido");
    expect(a.reprogramar).toMatchObject({ visible: true, habilitada: false });
    expect(a.reprogramar.motivo).toContain("sacá 2 No asignado");
    expect(a.ayuda).toContain("Para asignar");
    expect(a.ayuda).toContain("Para reprogramar");
  });

  it("asignados + sin chofer → explica que no se mezclan", () => {
    const a = analizarSeleccion([
      { estado: "PENDIENTE", tieneRuta: false },
      { estado: "ASIGNADO", tieneRuta: true },
    ]);
    expect(a.asignar.habilitada).toBe(false);
    expect(a.asignar.motivo).toContain("no se pueden mezclar");
  });

  it("vacío → nada visible", () => {
    const a = analizarSeleccion([]);
    expect(a.asignar.visible || a.reprogramar.visible).toBe(false);
  });
});
