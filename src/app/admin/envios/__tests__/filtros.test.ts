import { describe, expect, it } from "vitest";
import {
  buildEnviosWhere,
  envioDetailHref,
  enviosFiltersToSearchParams,
  enviosListHref,
  hasActiveEnviosFilters,
  kpiEstadoHref,
  parseEnviosFilters,
  resolveFechaRange,
  sanitizeVolverQuery,
  sinUbicacionHref,
} from "@/app/admin/envios/filtros";
import { pinnedPageWindow, paginationMeta } from "@/lib/pagination";

// 2026-12-04 23:30 en AR (UTC−3) = 2026-12-05 02:30 UTC
const NOW_NOCHE_AR = new Date("2026-12-05T02:30:00.000Z");

describe("parseEnviosFilters", () => {
  it("vacío → sin filtros, página 1", () => {
    const f = parseEnviosFilters({});
    expect(f.page).toBe(1);
    expect(f.fechaPor).toBe("carga");
    expect(hasActiveEnviosFilters(f)).toBe(false);
  });

  it("parsea todos los filtros conocidos", () => {
    const f = parseEnviosFilters({
      q: "  #1234 ",
      estado: "FALLIDO",
      clienteId: "cl_1",
      choferId: "ch_1",
      zonaId: "z1",
      ubicacion: "sin",
      fecha: "7d",
      fechaPor: "actividad",
      page: "3",
    });
    expect(f).toMatchObject({
      q: "#1234",
      estado: "FALLIDO",
      clienteId: "cl_1",
      choferId: "ch_1",
      zonaId: "z1",
      sinUbicacion: true,
      fecha: "7d",
      fechaPor: "actividad",
      page: 3,
    });
    expect(hasActiveEnviosFilters(f)).toBe(true);
  });

  it("descarta valores inválidos", () => {
    const f = parseEnviosFilters({
      estado: "BORRADO",
      clienteId: "x'; DROP",
      fecha: "ayer",
      desde: "2026-13-40",
      page: "-2",
    });
    expect(f.estado).toBeNull();
    expect(f.clienteId).toBeNull();
    expect(f.fecha).toBeNull();
    expect(f.desde).toBeNull();
    expect(f.page).toBe(1);
  });

  it("legacy ?fecha=YYYY-MM-DD → rango de un día", () => {
    const f = parseEnviosFilters({ fecha: "2026-12-01" });
    expect(f.fecha).toBeNull();
    expect(f.desde).toBe("2026-12-01");
    expect(f.hasta).toBe("2026-12-01");
  });

  it("rango invertido se corrige", () => {
    const f = parseEnviosFilters({ desde: "2026-12-10", hasta: "2026-12-01" });
    expect(f.desde).toBe("2026-12-01");
    expect(f.hasta).toBe("2026-12-10");
  });

  it("acepta pseudo-estado POR_ASIGNAR", () => {
    expect(parseEnviosFilters({ estado: "POR_ASIGNAR" }).estado).toBe(
      "POR_ASIGNAR",
    );
  });

  it("array de valores toma el primero", () => {
    expect(parseEnviosFilters({ estado: ["ENTREGADO", "FALLIDO"] }).estado).toBe(
      "ENTREGADO",
    );
  });
});

describe("resolveFechaRange (horario AR)", () => {
  it("hoy a las 23:30 AR sigue siendo el día AR (no el UTC)", () => {
    const r = resolveFechaRange(
      { fecha: "hoy", desde: null, hasta: null },
      NOW_NOCHE_AR,
    );
    expect(r?.gte?.toISOString()).toBe("2026-12-04T03:00:00.000Z");
    expect(r?.lt?.toISOString()).toBe("2026-12-05T03:00:00.000Z");
  });

  it("últimos 7 días incluye hoy y 6 días atrás", () => {
    const r = resolveFechaRange(
      { fecha: "7d", desde: null, hasta: null },
      NOW_NOCHE_AR,
    );
    expect(r?.gte?.toISOString()).toBe("2026-11-28T03:00:00.000Z");
    expect(r?.lt?.toISOString()).toBe("2026-12-05T03:00:00.000Z");
  });

  it("rango desde/hasta inclusive", () => {
    const r = resolveFechaRange({
      fecha: null,
      desde: "2026-12-01",
      hasta: "2026-12-02",
    });
    expect(r?.gte?.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(r?.lt?.toISOString()).toBe("2026-12-03T03:00:00.000Z");
  });

  it("solo desde → abierto", () => {
    const r = resolveFechaRange({ fecha: null, desde: "2026-12-01", hasta: null });
    expect(r?.gte).toBeDefined();
    expect(r?.lt).toBeUndefined();
  });

  it("sin fecha → null", () => {
    expect(resolveFechaRange({ fecha: null, desde: null, hasta: null })).toBeNull();
  });
});

describe("buildEnviosWhere", () => {
  const L1 = "logistica-aaa";

  it("el scope de la logística va siempre primero en el AND", () => {
    const f = parseEnviosFilters({ q: "juan", ubicacion: "sin" });
    const where = buildEnviosWhere(f, L1);
    const and = where.AND as unknown[];
    expect(and[0]).toEqual({ cliente: { logisticaId: L1 } });
    // Búsqueda y "sin ubicación" son OR separados: no pisan el scope
    const ors = and.filter((c) => (c as { OR?: unknown }).OR);
    expect(ors).toHaveLength(2);
    expect(where).not.toHaveProperty("OR");
  });

  it("búsqueda incluye nº de pedido externo", () => {
    const where = buildEnviosWhere(parseEnviosFilters({ q: "#4521" }), L1);
    const json = JSON.stringify(where);
    expect(json).toContain('"externalId":{"contains":"4521"');
    expect(json).toContain('"externalOrderNumber":{"contains":"4521"');
  });

  it("chofer, zona, cliente y estado", () => {
    const where = buildEnviosWhere(
      parseEnviosFilters({
        choferId: "ch1",
        zonaId: "z1",
        clienteId: "c1",
        estado: "ENTREGADO",
      }),
      L1,
    );
    expect(where.AND).toEqual(
      expect.arrayContaining([
        { ruta: { is: { choferId: "ch1" } } },
        { zonaId: "z1" },
        { clienteId: "c1" },
        { estado: "ENTREGADO" },
      ]),
    );
  });

  it("sin ubicación = lat o lng nulos", () => {
    const where = buildEnviosWhere(parseEnviosFilters({ ubicacion: "sin" }), L1);
    expect(where.AND).toEqual(
      expect.arrayContaining([{ OR: [{ lat: null }, { lng: null }] }]),
    );
  });

  it("POR_ASIGNAR = pendientes + reprogramados sin ruta", () => {
    const where = buildEnviosWhere(
      parseEnviosFilters({ estado: "POR_ASIGNAR" }),
      L1,
    );
    expect(where.AND).toEqual(
      expect.arrayContaining([
        { estado: { in: ["PENDIENTE", "REPROGRAMADO"] }, rutaId: null },
      ]),
    );
  });

  it("fechaPor=actividad filtra por updatedAt; default por createdAt", () => {
    const porCarga = JSON.stringify(
      buildEnviosWhere(parseEnviosFilters({ fecha: "hoy" }), L1, NOW_NOCHE_AR),
    );
    expect(porCarga).toContain("createdAt");
    expect(porCarga).not.toContain("updatedAt");

    const porActividad = JSON.stringify(
      buildEnviosWhere(
        parseEnviosFilters({ fecha: "hoy", fechaPor: "actividad" }),
        L1,
        NOW_NOCHE_AR,
      ),
    );
    expect(porActividad).toContain("updatedAt");
  });

  it("logísticas distintas → where distintos", () => {
    const f = parseEnviosFilters({ estado: "PENDIENTE" });
    expect(buildEnviosWhere(f, "L1")).not.toEqual(buildEnviosWhere(f, "L2"));
  });
});

describe("links y volver", () => {
  it("query canónico ignora claves desconocidas y página 1", () => {
    const qs = enviosFiltersToSearchParams(
      parseEnviosFilters({ estado: "FALLIDO", page: "1", foo: "bar" }),
    ).toString();
    expect(qs).toBe("estado=FALLIDO");
  });

  it("fechaPor solo se serializa si hay fecha", () => {
    expect(
      enviosFiltersToSearchParams({ fechaPor: "actividad" }).toString(),
    ).toBe("");
  });

  it("KPI Entregado abre el listado filtrado por hoy (último cambio)", () => {
    const href = kpiEstadoHref("ENTREGADO");
    const f = parseEnviosFilters(
      Object.fromEntries(new URL(href, "http://x").searchParams),
    );
    expect(f.estado).toBe("ENTREGADO");
    expect(f.fecha).toBe("hoy");
    expect(f.fechaPor).toBe("actividad");
  });

  it("KPIs de stock no llevan fecha", () => {
    expect(kpiEstadoHref("PENDIENTE")).toBe("/admin/envios?estado=PENDIENTE");
    expect(kpiEstadoHref("FALLIDO")).toBe("/admin/envios?estado=FALLIDO");
  });

  it("sanitizeVolverQuery conserva filtros y descarta basura", () => {
    expect(
      sanitizeVolverQuery("estado=FALLIDO&page=2&redirect=https://evil.com"),
    ).toBe("estado=FALLIDO&page=2");
    expect(sanitizeVolverQuery(undefined)).toBe("");
    expect(sanitizeVolverQuery("//evil.com")).toBe("");
  });

  it("detalle con volver → ida y vuelta mantiene filtros", () => {
    const listQuery = "estado=FALLIDO&choferId=ch1&page=3";
    const href = envioDetailHref("env1", listQuery);
    const volver = new URL(href, "http://x").searchParams.get("volver");
    expect(enviosListHref(parseEnviosFilters(
      Object.fromEntries(new URLSearchParams(sanitizeVolverQuery(volver ?? ""))),
    ))).toBe("/admin/envios?estado=FALLIDO&choferId=ch1&page=3");
    expect(envioDetailHref("env1")).toBe("/admin/envios/env1");
  });

  it("sinUbicacionHref", () => {
    expect(sinUbicacionHref()).toBe("/admin/envios?ubicacion=sin");
    expect(sinUbicacionHref({ estado: "POR_ASIGNAR" })).toBe(
      "/admin/envios?estado=POR_ASIGNAR&ubicacion=sin",
    );
  });
});

describe("paginación con No asignados arriba", () => {
  it("página dentro del grupo fijado", () => {
    expect(pinnedPageWindow(120, 50, 50)).toEqual({
      pinnedSkip: 50,
      pinnedTake: 50,
      restSkip: 0,
      restTake: 0,
    });
  });

  it("página que cruza el borde", () => {
    expect(pinnedPageWindow(70, 50, 50)).toEqual({
      pinnedSkip: 50,
      pinnedTake: 20,
      restSkip: 0,
      restTake: 30,
    });
  });

  it("página después del grupo fijado", () => {
    expect(pinnedPageWindow(70, 100, 50)).toEqual({
      pinnedSkip: 70,
      pinnedTake: 0,
      restSkip: 30,
      restTake: 50,
    });
  });

  it("sin fijados = paginación normal", () => {
    expect(pinnedPageWindow(0, 100, 50)).toEqual({
      pinnedSkip: 0,
      pinnedTake: 0,
      restSkip: 100,
      restTake: 50,
    });
  });

  it("paginationMeta de 50 por página y clamp", () => {
    const meta = paginationMeta(101, 9, 50);
    expect(meta.totalPages).toBe(3);
    expect(meta.page).toBe(3);
    expect(meta.skip).toBe(100);
  });
});
