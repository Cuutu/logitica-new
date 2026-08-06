import { describe, expect, it } from "vitest";
import {
  canMarcarEntrega,
  isMarcarEventoIdempotent,
} from "@/lib/envio/marcar-evento";
import { normalizeWhatsAppPhone, getWhatsAppTestCandidates } from "@/lib/whatsapp/phone";
import { parseTrackingInput } from "@/lib/seguimiento-parse";
import { sortParadasMerged } from "@/lib/rutas/chofer-dia";
import { applyLocalOverrides } from "@/lib/chofer-offline/route-cache";
import { choferPhoneHref } from "@/lib/chofer-offline/utils";
import type { ChoferDiaView } from "@/lib/rutas/chofer-dia";

describe("parseTrackingInput", () => {
  it("acepta código crudo y con #", () => {
    expect(parseTrackingInput("DRCW3XNV")).toBe("DRCW3XNV");
    expect(parseTrackingInput("#abc123xyz")).toBe("abc123xyz");
  });

  it("extrae código desde URL", () => {
    expect(
      parseTrackingInput("https://www.tukit.app/seguimiento/cm123abc"),
    ).toBe("cm123abc");
    expect(parseTrackingInput("tukit.app/seguimiento/cm123abc?x=1")).toBe(
      "cm123abc",
    );
  });

  it("rechaza basura", () => {
    expect(parseTrackingInput("")).toBeNull();
    expect(parseTrackingInput("ab")).toBeNull();
    expect(parseTrackingInput("hola@mundo")).toBeNull();
  });
});

describe("formatNumeroEnvio", () => {
  it("muestra últimos 8 en mayúsculas", async () => {
    const { formatNumeroEnvio } = await import("@/lib/etiquetas/format");
    expect(formatNumeroEnvio("cmabcdefghijklmnop")).toBe("IJKLMNOP");
    expect(formatNumeroEnvio("corto")).toBe("CORTO");
  });
});

describe("normalizeWhatsAppPhone", () => {
  it("normaliza celular CABA con 0 y 15", () => {
    expect(normalizeWhatsAppPhone("011 15-2345-6789")).toBe("5491123456789");
  });

  it("normaliza 10 dígitos sin prefijo", () => {
    expect(normalizeWhatsAppPhone("11 2345 6789")).toBe("5491123456789");
  });

  it("respeta E.164 con 54", () => {
    expect(normalizeWhatsAppPhone("+54 9 11 2345-6789")).toBe("5491123456789");
  });

  it("inserta 9 móvil si falta en +54 11…", () => {
    expect(normalizeWhatsAppPhone("+541167580091")).toBe("5491167580091");
    expect(normalizeWhatsAppPhone("541167580091")).toBe("5491167580091");
  });

  it("genera candidatos sandbox 549 y 5411", () => {
    expect(getWhatsAppTestCandidates("+5491167580091")).toEqual([
      "5491167580091",
      "541167580091",
    ]);
  });

  it("retorna null si vacío", () => {
    expect(normalizeWhatsAppPhone("")).toBeNull();
  });
});

describe("marcarEvento idempotencia", () => {
  it("detecta entrega ya registrada", () => {
    expect(isMarcarEventoIdempotent("ENTREGADO", "ENTREGADO")).toBe(true);
    expect(isMarcarEventoIdempotent("FALLIDO", "FALLIDO")).toBe(true);
    expect(isMarcarEventoIdempotent("EN_CAMINO", "ENTREGADO")).toBe(false);
  });

  it("permite entregar desde EN_CAMINO", () => {
    expect(canMarcarEntrega("EN_CAMINO", "ENTREGADO")).toEqual({ ok: true });
  });

  it("bloquea entregar si ya falló", () => {
    const r = canMarcarEntrega("FALLIDO", "ENTREGADO");
    expect(r.ok).toBe(false);
  });
});

describe("sortParadasMerged", () => {
  it("prioriza EN_CAMINO, luego ASIGNADO, luego terminadas", () => {
    const sorted = sortParadasMerged([
      {
        id: "a",
        estado: "ASIGNADO",
        orden: 1,
        rutaCreatedAt: 1,
        rutaIndex: 0,
      },
      {
        id: "b",
        estado: "EN_CAMINO",
        orden: 2,
        rutaCreatedAt: 2,
        rutaIndex: 1,
      },
      {
        id: "c",
        estado: "ENTREGADO",
        orden: 1,
        rutaCreatedAt: 1,
        rutaIndex: 0,
      },
    ]);

    expect(sorted.map((s) => s.id)).toEqual(["b", "a", "c"]);
  });
});

describe("esProximaParadaEnRuta", () => {
  it("solo la primera no entregada ve GPS", async () => {
    const { esProximaParadaEnRuta } = await import("@/lib/seguimiento-mapa");
    const siblings = [
      { id: "julieta", estado: "EN_CAMINO" as const, orden: 1 },
      { id: "agustin", estado: "EN_CAMINO" as const, orden: 2 },
    ];
    expect(esProximaParadaEnRuta("julieta", siblings)).toBe(true);
    expect(esProximaParadaEnRuta("agustin", siblings)).toBe(false);
  });

  it("pasa al siguiente cuando la actual se entrega", async () => {
    const { esProximaParadaEnRuta } = await import("@/lib/seguimiento-mapa");
    const siblings = [
      { id: "julieta", estado: "ENTREGADO" as const, orden: 1 },
      { id: "agustin", estado: "EN_CAMINO" as const, orden: 2 },
    ];
    expect(esProximaParadaEnRuta("julieta", siblings)).toBe(false);
    expect(esProximaParadaEnRuta("agustin", siblings)).toBe(true);
  });
});

describe("isRutaEnviosCompleta", () => {
  it("true cuando todas las paradas están cerradas", async () => {
    const { isRutaEnviosCompleta } = await import("@/lib/rutas/finalize");
    expect(
      isRutaEnviosCompleta([
        { estado: "ENTREGADO" },
        { estado: "ENTREGADO" },
        { estado: "FALLIDO" },
      ]),
    ).toBe(true);
  });

  it("false si queda alguna abierta", async () => {
    const { isRutaEnviosCompleta } = await import("@/lib/rutas/finalize");
    expect(
      isRutaEnviosCompleta([
        { estado: "ENTREGADO" },
        { estado: "EN_CAMINO" },
      ]),
    ).toBe(false);
  });
});

describe("applyLocalOverrides", () => {
  const base: ChoferDiaView = {
    rutas: [{ id: "r1", createdAt: new Date() }],
    envios: [
      {
        id: "e1",
        destinatario: "A",
        direccion: "X",
        telefono: null,
        estado: "EN_CAMINO",
        orden: 1,
        notasEntrega: null,
        ventanaDesde: null,
        ventanaHasta: null,
        rutaId: "r1",
        ordenDisplay: 1,
        tipoOrigen: "CLIENTE",
        pagador: null,
        precioServicio: null,
        medioPagoPrevisto: null,
        estadoCobro: null,
        entregadoSinCobrarMotivo: null,
      },
      {
        id: "e2",
        destinatario: "B",
        direccion: "Y",
        telefono: null,
        estado: "ASIGNADO",
        orden: 2,
        notasEntrega: null,
        ventanaDesde: null,
        ventanaHasta: null,
        rutaId: "r1",
        ordenDisplay: 2,
        tipoOrigen: "CLIENTE",
        pagador: null,
        precioServicio: null,
        medioPagoPrevisto: null,
        estadoCobro: null,
        entregadoSinCobrarMotivo: null,
      },
    ],
    primaryRutaId: "r1",
    rutaCount: 1,
    rutaIniciada: true,
    puedeIniciar: true,
    completadas: 0,
    paradaActiva: undefined,
    progress: 0,
  };

  it("marca entregado local y recalcula progreso", () => {
    const overrides = new Map([["e1", "ENTREGADO" as const]]);
    const view = applyLocalOverrides(base, overrides);
    expect(view.envios[0]?.estado).toBe("ENTREGADO");
    expect(view.completadas).toBe(1);
    expect(view.progress).toBe(50);
  });
});

describe("choferPhoneHref", () => {
  it("arma wa.me con 549", () => {
    expect(choferPhoneHref("11 6758-0091", "whatsapp")).toBe(
      "https://wa.me/5491167580091",
    );
  });
});
