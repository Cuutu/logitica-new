import { describe, expect, it } from "vitest";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  AVISO_PROXIMO_PARADAS,
  seleccionarAvisosProximos,
  type ParadaAvisable,
} from "@/lib/notifications/aviso-proximo";
import {
  ordenarParadasPendientes,
  posicionEnCola,
} from "@/lib/seguimiento-cola";

const RUTA_1 = new Date("2026-12-04T09:00:00-03:00");
const RUTA_2 = new Date("2026-12-04T11:00:00-03:00");

function parada(
  id: string,
  over: Partial<ParadaAvisable> & { estado?: EstadoEnvio } = {},
): ParadaAvisable {
  return {
    id,
    estado: "EN_CAMINO",
    orden: null,
    rutaCreatedAt: RUTA_1,
    postergadoAt: null,
    avisoProximoAt: null,
    ...over,
  };
}

describe("ordenarParadasPendientes (cola del chofer)", () => {
  it("ordena por ruta (createdAt) y después por orden, sin las terminadas", () => {
    const res = ordenarParadasPendientes([
      parada("r2-1", { rutaCreatedAt: RUTA_2, orden: 1 }),
      parada("r1-2", { orden: 2 }),
      parada("r1-1", { orden: 1 }),
      parada("hecha", { orden: 0, estado: "ENTREGADO" }),
      parada("fallo", { orden: 0, estado: "FALLIDO" }),
      parada("cancelada", { orden: 0, estado: "CANCELADO" }),
    ]);
    expect(res.map((p) => p.id)).toEqual(["r1-1", "r1-2", "r2-1"]);
  });

  it("las postergadas van al final, en el orden en que se postergaron", () => {
    const res = ordenarParadasPendientes([
      parada("a", { orden: 1, postergadoAt: new Date("2026-12-04T12:30:00-03:00") }),
      parada("b", { orden: 2 }),
      parada("c", { orden: 3, postergadoAt: new Date("2026-12-04T12:00:00-03:00") }),
      parada("d", { orden: 4 }),
    ]);
    expect(res.map((p) => p.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("EN_CAMINO antes que ASIGNADO (ruta ya iniciada primero)", () => {
    const res = ordenarParadasPendientes([
      parada("asig", { estado: "ASIGNADO", orden: 1 }),
      parada("camino", { estado: "EN_CAMINO", orden: 5, rutaCreatedAt: RUTA_2 }),
    ]);
    expect(res.map((p) => p.id)).toEqual(["camino", "asig"]);
  });

  it("posicionEnCola cuenta las entregas antes y null si ya terminó", () => {
    const paradas = [
      parada("a", { orden: 1, estado: "ENTREGADO" }),
      parada("b", { orden: 2 }),
      parada("c", { orden: 3 }),
    ];
    expect(posicionEnCola("c", paradas)).toEqual({ enviosAntes: 1, totalPendientes: 2 });
    expect(posicionEnCola("b", paradas)).toEqual({ enviosAntes: 0, totalPendientes: 2 });
    expect(posicionEnCola("a", paradas)).toBeNull();
    expect(posicionEnCola("x", paradas)).toBeNull();
  });
});

describe("seleccionarAvisosProximos", () => {
  it("avisa a las primeras 3 pendientes con cuántas entregas tienen antes", () => {
    const res = seleccionarAvisosProximos([
      parada("p4", { orden: 4 }),
      parada("p1", { orden: 1 }),
      parada("p3", { orden: 3 }),
      parada("p2", { orden: 2 }),
    ]);
    expect(AVISO_PROXIMO_PARADAS).toBe(3);
    expect(res).toEqual([
      { envioId: "p1", enviosAntes: 0 },
      { envioId: "p2", enviosAntes: 1 },
      { envioId: "p3", enviosAntes: 2 },
    ]);
  });

  it("no repite a los ya avisados, pero siguen ocupando lugar en la cola", () => {
    const res = seleccionarAvisosProximos([
      parada("p1", { orden: 1, avisoProximoAt: new Date() }),
      parada("p2", { orden: 2, avisoProximoAt: new Date() }),
      parada("p3", { orden: 3 }),
      parada("p4", { orden: 4 }),
    ]);
    expect(res).toEqual([{ envioId: "p3", enviosAntes: 2 }]);
  });

  it("al entregar una, entra la siguiente (idempotente con lo ya avisado)", () => {
    const avisado = new Date();
    const res = seleccionarAvisosProximos([
      parada("p1", { orden: 1, estado: "ENTREGADO", avisoProximoAt: avisado }),
      parada("p2", { orden: 2, avisoProximoAt: avisado }),
      parada("p3", { orden: 3, avisoProximoAt: avisado }),
      parada("p4", { orden: 4 }),
      parada("p5", { orden: 5 }),
    ]);
    expect(res).toEqual([{ envioId: "p4", enviosAntes: 2 }]);
  });

  it("una postergada sale del top y no se avisa hasta que vuelva a acercarse", () => {
    const res = seleccionarAvisosProximos([
      parada("p1", { orden: 1, postergadoAt: new Date() }),
      parada("p2", { orden: 2 }),
      parada("p3", { orden: 3 }),
      parada("p4", { orden: 4 }),
    ]);
    expect(res.map((r) => r.envioId)).toEqual(["p2", "p3", "p4"]);
    expect(res[0]).toEqual({ envioId: "p2", enviosAntes: 0 });
  });

  it("solo avisa EN_CAMINO (una ASIGNADA del top no recibe aviso)", () => {
    const res = seleccionarAvisosProximos([
      parada("p1", { orden: 1 }),
      parada("asig", { orden: 1, estado: "ASIGNADO", rutaCreatedAt: RUTA_2 }),
    ]);
    expect(res).toEqual([{ envioId: "p1", enviosAntes: 0 }]);
  });

  it("sin paradas o n<=0 no avisa a nadie", () => {
    expect(seleccionarAvisosProximos([])).toEqual([]);
    expect(seleccionarAvisosProximos([parada("p1")], 0)).toEqual([]);
  });
});
