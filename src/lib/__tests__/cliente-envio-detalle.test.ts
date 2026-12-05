import { describe, expect, it } from "vitest";
import {
  buildIntentoFallido,
  buildPruebaEntrega,
  describirReceptor,
  documentoEnmascarado,
  puedeCancelarEnvioCliente,
  puedeEditarEnvioCliente,
  urlSegura,
} from "@/lib/cliente-envio-detalle";
import {
  cambioUbicacion,
  normalizarEdicionEnvioCliente,
  textoGeocodificar,
} from "@/lib/cliente-envio-edicion";
import { estadoRutasChofer } from "@/lib/cliente-rutas-estado";
import { textoPedidosEsperando } from "@/lib/cliente-pedidos-pendientes";

const ev = (over: Record<string, unknown>) => ({
  estado: "ENTREGADO" as const,
  createdAt: new Date("2026-12-04T15:00:00Z"),
  foto: null,
  firma: null,
  dniLast4: null,
  receptorTipo: null,
  receptorNombre: null,
  nota: null,
  ...over,
});

describe("prueba de entrega", () => {
  it("documento enmascarado y receptor", () => {
    expect(documentoEnmascarado("1234")).toBe("***1234");
    expect(documentoEnmascarado("30.111.222")).toBe("***1222");
    expect(documentoEnmascarado(null)).toBeNull();
    expect(describirReceptor({ receptorTipo: "FAMILIAR", receptorNombre: "Ana" })).toBe("Familiar · Ana");
    expect(describirReceptor({ receptorTipo: "TITULAR", receptorNombre: null })).toBe("Titular");
    expect(describirReceptor({ receptorTipo: null, receptorNombre: " Beto " })).toBe("Beto");
    expect(describirReceptor({ receptorTipo: null, receptorNombre: null })).toBeNull();
  });

  it("usa el último evento ENTREGADO", () => {
    const prueba = buildPruebaEntrega("ENTREGADO", [
      ev({ createdAt: new Date("2026-12-03T10:00:00Z"), dniLast4: "1111" }),
      ev({
        createdAt: new Date("2026-12-04T15:00:00Z"),
        dniLast4: "4321",
        receptorTipo: "PORTERO",
        receptorNombre: "Carlos",
        foto: "https://blob.example/f.jpg",
      }),
      ev({ estado: "EN_CAMINO", createdAt: new Date("2026-12-05T10:00:00Z") }),
    ]);
    expect(prueba).toEqual({
      entregadoAt: new Date("2026-12-04T15:00:00Z"),
      foto: "https://blob.example/f.jpg",
      firma: null,
      receptor: "Portero / encargado · Carlos",
      documento: "***4321",
    });
  });

  it("sin prueba si no está entregado; fallido trae el motivo", () => {
    expect(buildPruebaEntrega("FALLIDO", [ev({})])).toBeNull();
    expect(
      buildIntentoFallido("FALLIDO", [ev({ estado: "FALLIDO", nota: " Nadie en el domicilio " })]),
    ).toMatchObject({ motivo: "Nadie en el domicilio", foto: null });
    expect(buildIntentoFallido("ENTREGADO", [ev({ estado: "FALLIDO" })])).toBeNull();
  });

  it("descarta URLs que no son http(s)", () => {
    expect(urlSegura("javascript:alert(1)")).toBeNull();
    expect(urlSegura("https://ok.example/x.png")).toBe("https://ok.example/x.png");
  });
});

describe("puedeEditarEnvioCliente", () => {
  it("solo PENDIENTE y sin ruta", () => {
    expect(puedeEditarEnvioCliente({ estado: "PENDIENTE", rutaId: null })).toEqual({ ok: true });
    const conRuta = puedeEditarEnvioCliente({ estado: "PENDIENTE", rutaId: "r1" });
    expect(conRuta.ok).toBe(false);
    for (const estado of ["ASIGNADO", "EN_CAMINO", "ENTREGADO", "FALLIDO", "REPROGRAMADO", "CANCELADO"] as const) {
      const r = puedeEditarEnvioCliente({ estado, rutaId: null });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo.length).toBeGreaterThan(10);
    }
  });
});

describe("normalizarEdicionEnvioCliente", () => {
  const base = { id: "e1", destinatario: " Ana ", direccion: " Corrientes 1234 " };

  it("limpia campos y parsea la ventana en hora AR", () => {
    const r = normalizarEdicionEnvioCliente({
      ...base,
      telefono: " ",
      email: "ana@test.com",
      localidad: "CABA",
      ventanaDesde: "2026-12-04T14:00",
      ventanaHasta: "2026-12-04T18:00",
      lat: -34.6,
      lng: -58.4,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({
      destinatario: "Ana",
      telefono: null,
      direccion: "Corrientes 1234",
      localidad: "CABA",
      coords: { lat: -34.6, lng: -58.4 },
    });
    expect(r.data.ventanaDesde?.toISOString()).toBe("2026-12-04T17:00:00.000Z");
  });

  it("rechaza faltantes, email inválido y ventana invertida", () => {
    expect(normalizarEdicionEnvioCliente({ ...base, destinatario: " " }).ok).toBe(false);
    expect(normalizarEdicionEnvioCliente({ ...base, email: "x@" }).ok).toBe(false);
    expect(
      normalizarEdicionEnvioCliente({
        ...base,
        ventanaDesde: "2026-12-04T18:00",
        ventanaHasta: "2026-12-04T14:00",
      }).ok,
    ).toBe(false);
  });

  it("detecta cambio de ubicación y arma el texto a geocodificar", () => {
    expect(
      cambioUbicacion(
        { direccion: "Corrientes 1234", localidad: "CABA" },
        { direccion: " corrientes  1234 ", localidad: "caba" },
      ),
    ).toBe(false);
    expect(
      cambioUbicacion(
        { direccion: "Corrientes 1234", localidad: null },
        { direccion: "Corrientes 1234", localidad: "Lanús" },
      ),
    ).toBe(true);
    expect(textoGeocodificar("Corrientes 1234", "CABA")).toBe("Corrientes 1234, CABA");
    expect(textoGeocodificar("Corrientes 1234, CABA", "CABA")).toBe("Corrientes 1234, CABA");
    expect(textoGeocodificar("Corrientes 1234", null)).toBe("Corrientes 1234");
  });
});

describe("inicio del cliente", () => {
  it("estado real de las rutas del chofer", () => {
    expect(estadoRutasChofer([{ estado: "PLANIFICADA" }])).toBe("PLANIFICADA");
    expect(estadoRutasChofer([{ estado: "FINALIZADA" }, { estado: "EN_CURSO" }])).toBe("EN_CAMINO");
    expect(estadoRutasChofer([{ estado: "FINALIZADA" }, { estado: "PLANIFICADA" }])).toBe("PLANIFICADA");
    expect(estadoRutasChofer([{ estado: "FINALIZADA" }])).toBe("FINALIZADA");
  });

  it("texto de pedidos esperando", () => {
    expect(textoPedidosEsperando(1)).toBe("Tenés 1 pedido de tu tienda esperando");
    expect(textoPedidosEsperando(4)).toBe("Tenés 4 pedidos de tu tienda esperando");
  });
});

describe("puedeCancelarEnvioCliente", () => {
  const pendiente = { estado: "PENDIENTE" as const, rutaId: null };

  it("permite cancelar envíos cargados en el portal o a mano", () => {
    expect(puedeCancelarEnvioCliente({ ...pendiente, origen: "PORTAL" })).toEqual({ ok: true });
    expect(puedeCancelarEnvioCliente({ ...pendiente, origen: "CSV" })).toEqual({ ok: true });
  });

  it("los pedidos de Tiendanube y Mercado Libre se cancelan en la plataforma", () => {
    expect(puedeCancelarEnvioCliente({ ...pendiente, origen: "TIENDANUBE" })).toEqual({
      ok: false,
      motivo: "Este pedido viene de Tiendanube: cancelalo desde ahí.",
    });
    expect(puedeCancelarEnvioCliente({ ...pendiente, origen: "MERCADOLIBRE" })).toEqual({
      ok: false,
      motivo: "Este pedido viene de Mercado Libre: cancelalo desde ahí.",
    });
  });

  it("si ya no es editable, gana ese motivo", () => {
    const r = puedeCancelarEnvioCliente({ estado: "ASIGNADO", rutaId: "r1", origen: "TIENDANUBE" });
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.motivo).toContain("ruta de reparto");
  });
});
