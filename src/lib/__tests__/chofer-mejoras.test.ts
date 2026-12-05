import { describe, expect, it } from "vitest";
import { parseReceptorEntrega } from "@/lib/envio/receptor";
import {
  armarNotaFallo,
  elegirParadaActiva,
  etiquetaPedidoParada,
  etiquetaTiendaParada,
  numerarParadas,
  ordenarParadas,
  rangoParada,
  resumirJornada,
  textoAvisoManana,
} from "@/lib/envio/paradas-chofer";
import { buildParadasDia, sortParadasMerged } from "@/lib/rutas/chofer-dia";
import type { ChoferDiaView } from "@/lib/rutas/chofer-dia";
import {
  choferNavUrl,
  direccionConLocalidad,
  isLikelyNetworkError,
} from "@/lib/chofer-offline/utils";
import {
  calcularDimensionesReducidas,
  nombreJpg,
} from "@/lib/chofer-offline/image";
import {
  MAX_INTENTOS_ERROR_SERVIDOR,
  SyncRechazadoError,
  clasificarErrorSync,
  itemTrasErrorSync,
} from "@/lib/chofer-offline/sync-errors";
import { applyLocalOverrides } from "@/lib/chofer-offline/route-cache";
import type { PendingDelivery } from "@/lib/chofer-offline/types";
import type { EstadoEnvio } from "@/generated/prisma/client";

describe("parseReceptorEntrega", () => {
  it("titular solo necesita DNI y no guarda nombre", () => {
    const r = parseReceptorEntrega({ receptorTipo: "TITULAR", dni: "30.123.456" });
    expect(r).toEqual({
      ok: true,
      value: {
        receptorTipo: "TITULAR",
        receptorNombre: null,
        dni: "30123456",
        dniLast4: "3456",
      },
    });
  });

  it("sin tipo asume titular (colas offline viejas)", () => {
    const r = parseReceptorEntrega({ dni: "1234567" });
    expect(r.ok && r.value.receptorTipo).toBe("TITULAR");
  });

  it("si no es el titular exige nombre", () => {
    const r = parseReceptorEntrega({ receptorTipo: "PORTERO", dni: "30123456" });
    expect(r).toEqual({ ok: false, error: "Escribí el nombre de quien recibió" });
    const ok = parseReceptorEntrega({
      receptorTipo: "familiar",
      receptorNombre: "  Ana   (hermana) ",
      dni: "30123456",
    });
    expect(ok.ok && ok.value).toMatchObject({
      receptorTipo: "FAMILIAR",
      receptorNombre: "Ana (hermana)",
    });
  });

  it("DNI siempre obligatorio y válido", () => {
    expect(parseReceptorEntrega({ receptorTipo: "TITULAR", dni: "" }).ok).toBe(false);
    expect(parseReceptorEntrega({ receptorTipo: "TITULAR", dni: "123" }).ok).toBe(false);
  });

  it("rechaza tipos desconocidos y nombres larguísimos", () => {
    expect(parseReceptorEntrega({ receptorTipo: "JEFE", dni: "30123456" }).ok).toBe(false);
    expect(
      parseReceptorEntrega({
        receptorTipo: "OTRO",
        receptorNombre: "x".repeat(81),
        dni: "30123456",
      }).ok,
    ).toBe(false);
  });
});

describe("numerarParadas", () => {
  it("numera por ruta (creación) y orden, sin orden al final", () => {
    const rutas = [
      {
        id: "r2",
        createdAt: new Date("2026-12-04T12:00:00Z"),
        envios: [
          { id: "c", orden: 1 },
          { id: "d", orden: null },
        ],
      },
      {
        id: "r1",
        createdAt: new Date("2026-12-04T10:00:00Z"),
        envios: [
          { id: "b", orden: 2 },
          { id: "a", orden: 1 },
        ],
      },
    ];
    expect(numerarParadas(rutas).map((p) => [p.envio.id, p.numero])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
      ["d", 4],
    ]);
  });
});

describe("orden de trabajo", () => {
  const p = (id: string, estado: EstadoEnvio, posicion: number, postergadoAt?: string) => ({
    id,
    estado,
    posicion,
    postergadoAt: postergadoAt ?? null,
  });

  it("en camino → asignadas → postergadas (por hora) → cerradas", () => {
    const items = [
      p("cerrada", "ENTREGADO", 1),
      p("post-tarde", "EN_CAMINO", 2, "2026-12-04T15:00:00Z"),
      p("asignada", "ASIGNADO", 3),
      p("post-temprano", "EN_CAMINO", 4, "2026-12-04T14:00:00Z"),
      p("camino-5", "EN_CAMINO", 5),
      p("camino-6", "EN_CAMINO", 6),
    ];
    const sorted = ordenarParadas(items, (i) => i.posicion);
    expect(sorted.map((i) => i.id)).toEqual([
      "camino-5",
      "camino-6",
      "asignada",
      "post-temprano",
      "post-tarde",
      "cerrada",
    ]);
  });

  it("una parada cerrada ya no cuenta como postergada", () => {
    expect(rangoParada({ estado: "ENTREGADO", postergadoAt: new Date() })).toBe(3);
  });

  it("la activa es la primera en camino; postergada solo si no queda otra", () => {
    const sorted = ordenarParadas(
      [p("post", "EN_CAMINO", 1, "2026-12-04T14:00:00Z"), p("normal", "EN_CAMINO", 2)],
      (i) => i.posicion,
    );
    expect(elegirParadaActiva(sorted)?.id).toBe("normal");
    expect(
      elegirParadaActiva([p("post", "EN_CAMINO", 1, "2026-12-04T14:00:00Z")])?.id,
    ).toBe("post");
    expect(elegirParadaActiva([p("x", "ENTREGADO", 1)])).toBeUndefined();
  });

  it("sortParadasMerged sigue igual sin postergadoAt (seguimiento)", () => {
    const sorted = sortParadasMerged([
      { id: "a", estado: "ASIGNADO", orden: 1, rutaCreatedAt: 1, rutaIndex: 0 },
      { id: "b", estado: "EN_CAMINO", orden: 2, rutaCreatedAt: 1, rutaIndex: 0 },
      {
        id: "c",
        estado: "EN_CAMINO",
        orden: 1,
        rutaCreatedAt: 1,
        rutaIndex: 0,
        postergadoAt: new Date(),
      },
    ]);
    expect(sorted.map((s) => s.id)).toEqual(["b", "a", "c"]);
  });
});

function envioRow(
  id: string,
  orden: number | null,
  estado: EstadoEnvio,
  extra: Partial<Parameters<typeof buildParadasDia>[0][number]["envios"][number]> = {},
) {
  return {
    id,
    destinatario: `Dest ${id}`,
    direccion: "Calle 1",
    localidad: null,
    lat: null,
    lng: null,
    telefono: null,
    estado,
    orden,
    notasEntrega: null,
    ventanaDesde: null,
    ventanaHasta: null,
    tipoOrigen: "CLIENTE" as const,
    pagador: null,
    precioServicio: null,
    medioPagoPrevisto: null,
    estadoCobro: null,
    entregadoSinCobrarMotivo: null,
    postergadoAt: null,
    externalOrderNumber: null,
    externalId: null,
    remitenteNombre: null,
    cliente: { nombre: "Tienda" },
    ...extra,
  };
}

describe("buildParadasDia", () => {
  const ruta = (envios: ReturnType<typeof envioRow>[]) => [
    { id: "r1", createdAt: new Date("2026-12-04T10:00:00Z"), envios },
  ];

  it("el número no cambia al entregar", () => {
    const antes = buildParadasDia(
      ruta([envioRow("a", 1, "EN_CAMINO"), envioRow("b", 2, "EN_CAMINO")]),
    );
    const despues = buildParadasDia(
      ruta([envioRow("a", 1, "ENTREGADO"), envioRow("b", 2, "EN_CAMINO")]),
    );
    const num = (list: typeof antes) =>
      Object.fromEntries(list.map((e) => [e.id, e.ordenDisplay]));
    expect(num(antes)).toEqual({ a: 1, b: 2 });
    expect(num(despues)).toEqual({ a: 1, b: 2 });
    expect(despues.map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("postergada va al final con su número; una postergación vieja no cuenta", () => {
    const hoy = new Date("2026-12-04T03:00:00Z");
    const list = buildParadasDia(
      ruta([
        envioRow("a", 1, "EN_CAMINO", { postergadoAt: new Date("2026-12-04T15:00:00Z") }),
        envioRow("b", 2, "EN_CAMINO"),
        envioRow("c", 3, "EN_CAMINO", { postergadoAt: new Date("2026-12-03T15:00:00Z") }),
      ]),
      { postergadoDesde: hoy },
    );
    expect(list.map((e) => [e.id, e.ordenDisplay])).toEqual([
      ["b", 2],
      ["c", 3],
      ["a", 1],
    ]);
    expect(list.find((e) => e.id === "c")?.postergadoAt).toBeNull();
  });

  it("arma tienda, pedido y coordenadas", () => {
    const [e] = buildParadasDia(
      ruta([
        envioRow("a", 1, "EN_CAMINO", {
          externalOrderNumber: "42",
          lat: -34.6,
          lng: -58.4,
          localidad: "Lanús",
        }),
      ]),
    );
    expect(e).toMatchObject({
      clienteNombre: "Tienda",
      numeroPedido: "#42",
      lat: -34.6,
      lng: -58.4,
      localidad: "Lanús",
    });
  });
});

describe("etiquetas de tarjeta", () => {
  it("tienda o particular", () => {
    expect(etiquetaTiendaParada({ tipoOrigen: "CLIENTE", clienteNombre: "Muff" })).toBe("Muff");
    expect(
      etiquetaTiendaParada({ tipoOrigen: "PARTICULAR", remitenteNombre: "Juan" }),
    ).toBe("Particular · Juan");
    expect(etiquetaTiendaParada({ tipoOrigen: "PARTICULAR" })).toBe("Envío particular");
  });

  it("pedido: número visible primero, después id externo", () => {
    expect(etiquetaPedidoParada({ externalOrderNumber: "42", externalId: "999" })).toBe("#42");
    expect(etiquetaPedidoParada({ externalId: "2000001" })).toBe("#2000001");
    expect(etiquetaPedidoParada({ externalOrderNumber: "#7" })).toBe("#7");
    expect(etiquetaPedidoParada({})).toBeNull();
  });

  it("nota de fallido y aviso de mañana", () => {
    expect(armarNotaFallo("Nadie en el domicilio", "")).toBe("Nadie en el domicilio");
    expect(armarNotaFallo("Nadie en el domicilio", "toqué timbre")).toBe(
      "Nadie en el domicilio. toqué timbre",
    );
    expect(armarNotaFallo("Otro", " perro suelto ")).toBe("perro suelto");
    expect(textoAvisoManana(0)).toBeNull();
    expect(textoAvisoManana(1)).toBe("Mañana tenés 1 parada");
    expect(textoAvisoManana(12)).toBe("Mañana tenés 12 paradas");
  });
});

describe("resumirJornada", () => {
  it("cuenta entregadas, fallidas y cobros en mano", () => {
    const r = resumirJornada(
      [
        { envios: [{ estado: "ENTREGADO" }, { estado: "FALLIDO" }] },
        { envios: [{ estado: "ENTREGADO" }, { estado: "CANCELADO" }] },
      ],
      [
        { importe: "1500.50", medioPago: "EFECTIVO" },
        { importe: { toString: () => "2000" }, medioPago: "TRANSFERENCIA" },
        { importe: null, medioPago: null },
      ],
    );
    expect(r).toEqual({
      rutas: 2,
      paradas: 4,
      entregadas: 2,
      fallidas: 1,
      aRendir: { cantidad: 3, total: 3500.5, efectivo: 1500.5 },
    });
  });
});

describe("choferNavUrl", () => {
  it("usa coordenadas si existen", () => {
    const dest = { direccion: "Calle 1", lat: -34.6037221, lng: -58.3815591 };
    expect(choferNavUrl(dest, "google")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-34.603722,-58.381559",
    );
    expect(choferNavUrl(dest, "waze")).toBe(
      "https://waze.com/ul?ll=-34.603722,-58.381559&navigate=yes",
    );
  });

  it("sin coordenadas (o 0,0) usa dirección + localidad", () => {
    expect(
      choferNavUrl({ direccion: "Av. Mitre 100", localidad: "Avellaneda" }, "google"),
    ).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("Av. Mitre 100, Avellaneda")}`,
    );
    expect(
      choferNavUrl({ direccion: "Av. Mitre 100", lat: 0, lng: 0 }, "waze"),
    ).toBe(`https://waze.com/ul?q=${encodeURIComponent("Av. Mitre 100")}&navigate=yes`);
  });

  it("no repite la localidad", () => {
    expect(direccionConLocalidad("Mitre 100, Lanús Oeste", "lanus")).toBe(
      "Mitre 100, Lanús Oeste",
    );
    expect(direccionConLocalidad("Mitre 100", null)).toBe("Mitre 100");
  });
});

describe("isLikelyNetworkError / clasificarErrorSync", () => {
  it("fetch caído es red; error de negocio y excepción del servidor no", () => {
    expect(isLikelyNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isLikelyNetworkError(new Error("Load failed"))).toBe(true);
    expect(isLikelyNetworkError(new Error("La parada ya fue cerrada"))).toBe(false);

    expect(clasificarErrorSync(new TypeError("Failed to fetch"))).toBe("red");
    expect(clasificarErrorSync(new SyncRechazadoError("Parada no disponible"))).toBe(
      "rechazado",
    );
    expect(
      clasificarErrorSync(new Error("An error occurred in the Server Components render")),
    ).toBe("servidor");
  });
});

describe("itemTrasErrorSync", () => {
  const base: PendingDelivery = {
    id: "q1",
    envioId: "e1",
    destinatario: "Ana",
    estado: "ENTREGADO",
    queuedAt: "2026-12-04T12:00:00.000Z",
  };
  const now = new Date("2026-12-04T13:00:00.000Z");

  it("red: queda igual (pendiente)", () => {
    expect(itemTrasErrorSync(base, "red", "x", now)).toBe(base);
  });

  it("rechazo de negocio: fallida al toque, con mensaje", () => {
    expect(itemTrasErrorSync(base, "rechazado", "Ya cerrada", now)).toMatchObject({
      status: "failed",
      lastError: "Ya cerrada",
      failedAt: now.toISOString(),
    });
  });

  it("error del servidor: reintenta y después de varios queda fallida", () => {
    let item = base;
    for (let i = 1; i < MAX_INTENTOS_ERROR_SERVIDOR; i++) {
      item = itemTrasErrorSync(item, "servidor", "500", now);
      expect(item.status).toBe("pending");
      expect(item.attempts).toBe(i);
    }
    item = itemTrasErrorSync(item, "servidor", "500", now);
    expect(item.status).toBe("failed");
  });
});

describe("compresión de fotos", () => {
  it("achica al lado mayor sin agrandar", () => {
    expect(calcularDimensionesReducidas(4000, 3000, 1280)).toEqual({
      width: 1280,
      height: 960,
      reducida: true,
    });
    expect(calcularDimensionesReducidas(3000, 4000, 1280)).toEqual({
      width: 960,
      height: 1280,
      reducida: true,
    });
    expect(calcularDimensionesReducidas(800, 600, 1280)).toEqual({
      width: 800,
      height: 600,
      reducida: false,
    });
    expect(calcularDimensionesReducidas(0, 600).width).toBe(0);
  });

  it("renombra a .jpg", () => {
    expect(nombreJpg("IMG_1234.HEIC")).toBe("IMG_1234.jpg");
    expect(nombreJpg("foto")).toBe("foto.jpg");
    expect(nombreJpg(".png")).toBe("foto.jpg");
  });
});

describe("applyLocalOverrides (mismo número online/offline)", () => {
  const parada = (id: string, estado: EstadoEnvio, ordenDisplay: number) => ({
    id,
    destinatario: id,
    direccion: "X",
    telefono: null,
    estado,
    orden: ordenDisplay,
    notasEntrega: null,
    ventanaDesde: null,
    ventanaHasta: null,
    rutaId: "r1",
    ordenDisplay,
    tipoOrigen: "CLIENTE" as const,
    pagador: null,
    precioServicio: null,
    medioPagoPrevisto: null,
    estadoCobro: null,
    entregadoSinCobrarMotivo: null,
  });
  const dia: ChoferDiaView = {
    rutas: [{ id: "r1", createdAt: new Date() }],
    envios: [parada("a", "EN_CAMINO", 1), parada("b", "EN_CAMINO", 2), parada("c", "ENTREGADO", 3)],
    primaryRutaId: "r1",
    rutaCount: 1,
    rutaIniciada: true,
    puedeIniciar: false,
    completadas: 1,
    paradaActiva: undefined,
    progress: 33,
  };

  it("no cambia números y la activa pasa a la siguiente", () => {
    const v = applyLocalOverrides(dia, new Map([["a", "ENTREGADO" as const]]));
    expect(v.envios.map((e) => e.ordenDisplay)).toEqual([1, 2, 3]);
    expect(v.paradaActiva?.id).toBe("b");
    expect(v.completadas).toBe(2);
  });

  it("no reabre una parada que el servidor ya cerró", () => {
    const v = applyLocalOverrides(dia, new Map([["c", "EN_CAMINO" as const]]));
    expect(v.envios.find((e) => e.id === "c")?.estado).toBe("ENTREGADO");
  });

  it("postergada local manda la activa a la siguiente", () => {
    const v = applyLocalOverrides(dia, new Map(), new Map([["a", new Date()]]));
    expect(v.paradaActiva?.id).toBe("b");
    expect(v.envios.find((e) => e.id === "a")?.postergadoAt).toBeInstanceOf(Date);
  });
});
