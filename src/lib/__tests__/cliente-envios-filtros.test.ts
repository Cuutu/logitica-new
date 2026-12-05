import { describe, expect, it } from "vitest";
import {
  buildClienteEnviosWhere,
  CLIENTE_VISTAS,
  clienteVistaHref,
  clienteVistaWhere,
  parseClienteEnviosFiltros,
} from "@/lib/cliente-envios-filtros";

const NOW = new Date("2026-12-04T02:30:00Z"); // 3 dic 23:30 en AR

describe("parseClienteEnviosFiltros", () => {
  it("fecha por defecto = hoy en hora argentina", () => {
    expect(parseClienteEnviosFiltros({}, NOW).fecha).toBe("2026-12-03");
  });

  it("ignora estado, vista y fecha inválidos", () => {
    const f = parseClienteEnviosFiltros(
      { estado: "HACKEADO", vista: "todo", fecha: "2026-02-31" },
      NOW,
    );
    expect(f).toEqual({ estado: undefined, vista: undefined, fecha: "2026-12-03", q: undefined });
  });

  it("acepta valores válidos", () => {
    expect(
      parseClienteEnviosFiltros({ estado: "FALLIDO", vista: "fallidos", fecha: "2026-11-30", q: " ana " }, NOW),
    ).toEqual({ estado: "FALLIDO", vista: "fallidos", fecha: "2026-11-30", q: "ana" });
  });
});

describe("buildClienteEnviosWhere (aislamiento por tienda)", () => {
  it("siempre filtra por el cliente de la sesión", () => {
    for (const vista of CLIENTE_VISTAS) {
      const where = buildClienteEnviosWhere("cli-1", { vista, fecha: "2026-12-04", q: "x" });
      expect(where.clienteId).toBe("cli-1");
    }
    expect(buildClienteEnviosWhere("cli-1", { fecha: "2026-12-04" })).toEqual({ clienteId: "cli-1" });
  });

  it("un parámetro no puede pisar el clienteId", () => {
    const filtros = parseClienteEnviosFiltros({
      estado: "ENTREGADO",
      q: "x",
      clienteId: "otro",
    } as never);
    const where = buildClienteEnviosWhere("cli-1", filtros);
    expect(where.clienteId).toBe("cli-1");
    expect(JSON.stringify(where)).not.toContain("otro");
  });

  it("sin clienteId no arma consulta", () => {
    expect(() => buildClienteEnviosWhere("", { fecha: "2026-12-04" })).toThrow();
  });
});

describe("criterios de las tarjetas", () => {
  const dia = {
    gte: new Date("2026-12-04T03:00:00.000Z"),
    lt: new Date("2026-12-05T03:00:00.000Z"),
  };

  it("sin ruta: pendientes sin ruta de cualquier fecha", () => {
    expect(clienteVistaWhere("sin-ruta", "2026-12-04")).toEqual({
      rutaId: null,
      estado: { in: ["PENDIENTE", "REPROGRAMADO"] },
    });
  });

  it("en ruta: ruta del día, sin resolver", () => {
    expect(clienteVistaWhere("en-ruta", "2026-12-04")).toEqual({
      ruta: { is: { fecha: dia } },
      estado: { in: ["PENDIENTE", "ASIGNADO", "EN_CAMINO", "REPROGRAMADO"] },
    });
  });

  it("entregados / fallidos: por el evento del día (AR), no por updatedAt", () => {
    expect(clienteVistaWhere("entregados", "2026-12-04")).toEqual({
      estado: "ENTREGADO",
      eventos: { some: { estado: "ENTREGADO", createdAt: dia } },
    });
    expect(clienteVistaWhere("fallidos", "2026-12-04")).toEqual({
      estado: "FALLIDO",
      eventos: { some: { estado: "FALLIDO", createdAt: dia } },
    });
  });

  it("el link de la tarjeta reproduce el mismo filtro", () => {
    expect(clienteVistaHref("entregados", "2026-12-04")).toBe(
      "/cliente/envios?vista=entregados&fecha=2026-12-04",
    );
    expect(clienteVistaHref("sin-ruta", "2026-12-04")).toBe("/cliente/envios?vista=sin-ruta");

    const url = new URL(clienteVistaHref("fallidos", "2026-12-04"), "https://x.test");
    const filtros = parseClienteEnviosFiltros(Object.fromEntries(url.searchParams), NOW);
    expect(buildClienteEnviosWhere("cli-1", filtros)).toEqual(
      buildClienteEnviosWhere("cli-1", { vista: "fallidos", fecha: "2026-12-04" }),
    );
  });
});
