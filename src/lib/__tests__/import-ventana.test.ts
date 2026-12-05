import { describe, expect, it } from "vitest";
import { parseHorarioImport, parseVentanaImport } from "@/lib/import-ventana";

// 4/12 a las 23:30 AR = 5/12 02:30 UTC: el "día de carga" es el 4 en AR.
const NOW = new Date("2026-12-05T02:30:00.000Z");
const iso = (d: Date | null | undefined) => d?.toISOString() ?? d;

describe("parseHorarioImport", () => {
  it("solo hora → esa hora AR del día de carga", () => {
    expect(iso(parseHorarioImport("14:00", NOW))).toBe("2026-12-04T17:00:00.000Z");
    expect(iso(parseHorarioImport("9:30", NOW))).toBe("2026-12-04T12:30:00.000Z");
    expect(iso(parseHorarioImport("14.00", NOW))).toBe("2026-12-04T17:00:00.000Z");
    expect(iso(parseHorarioImport("14:00:00", NOW))).toBe("2026-12-04T17:00:00.000Z");
    expect(iso(parseHorarioImport("14hs", NOW))).toBe("2026-12-04T17:00:00.000Z");
    expect(iso(parseHorarioImport("14", NOW))).toBe("2026-12-04T17:00:00.000Z");
  });

  it("entiende AM/PM (Excel con formato inglés)", () => {
    expect(iso(parseHorarioImport("2:00 PM", NOW))).toBe("2026-12-04T17:00:00.000Z");
    expect(iso(parseHorarioImport("12:15 a.m.", NOW))).toBe("2026-12-04T03:15:00.000Z");
    expect(iso(parseHorarioImport("12:00 PM", NOW))).toBe("2026-12-04T15:00:00.000Z");
  });

  it("fecha completa en ISO o día/mes/año, en hora AR", () => {
    expect(iso(parseHorarioImport("2026-12-10T09:00", NOW))).toBe("2026-12-10T12:00:00.000Z");
    expect(iso(parseHorarioImport("2026-12-10 09:00", NOW))).toBe("2026-12-10T12:00:00.000Z");
    expect(iso(parseHorarioImport("10/12/2026 09:00", NOW))).toBe("2026-12-10T12:00:00.000Z");
  });

  it("vacío es null y lo que no se entiende es undefined", () => {
    expect(parseHorarioImport("", NOW)).toBeNull();
    expect(parseHorarioImport(undefined, NOW)).toBeNull();
    expect(parseHorarioImport("a la tarde", NOW)).toBeUndefined();
    expect(parseHorarioImport("25:00", NOW)).toBeUndefined();
    expect(parseHorarioImport("13:00 PM", NOW)).toBeUndefined();
  });
});

describe("parseVentanaImport", () => {
  it("devuelve desde y hasta", () => {
    const r = parseVentanaImport({ ventana_desde: "14:00", ventana_hasta: "18:00" }, NOW);
    expect(r).toEqual({
      ok: true,
      desde: new Date("2026-12-04T17:00:00.000Z"),
      hasta: new Date("2026-12-04T21:00:00.000Z"),
    });
  });

  it("sin horario no es error", () => {
    expect(parseVentanaImport({}, NOW)).toEqual({ ok: true, desde: null, hasta: null });
  });

  it("avisa qué columna no se entendió", () => {
    const r = parseVentanaImport({ ventana_desde: "mañana" }, NOW);
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.motivo).toContain('"desde" no reconocido (mañana)');
  });

  it("hasta tiene que ser después de desde", () => {
    const r = parseVentanaImport({ ventana_desde: "18:00", ventana_hasta: "14:00" }, NOW);
    expect(r).toEqual({
      ok: false,
      motivo: 'el horario "hasta" tiene que ser después de "desde"',
    });
  });
});
