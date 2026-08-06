import { describe, expect, it } from "vitest";
import {
  canTransitionEstadoCobro,
  computeRequiereRendicion,
  normalizePrecioServicio,
  validateParticularFields,
  CLIENTE_SYSTEM_KEY_PARTICULARES,
} from "@/lib/particulares/domain";

describe("particulares — validación alta", () => {
  it("exige destinatario, teléfono, dirección, precio y pagador", () => {
    expect(
      validateParticularFields({
        destinatario: "",
        telefono: "11",
        direccion: "Calle 1",
        precioServicio: 100,
        pagador: "DESTINATARIO",
      }),
    ).toEqual({ error: "Nombre del destinatario es obligatorio" });

    expect(
      validateParticularFields({
        destinatario: "Ana",
        telefono: "",
        direccion: "Calle 1",
        precioServicio: 100,
        pagador: "DESTINATARIO",
      }),
    ).toEqual({ error: "Teléfono del destinatario es obligatorio" });

    expect(
      validateParticularFields({
        destinatario: "Ana",
        telefono: "115555",
        direccion: "Calle 1",
        precioServicio: 1500,
        pagador: "DESTINATARIO",
      }),
    ).toMatchObject({
      destinatario: "Ana",
      telefono: "115555",
      precioServicio: 1500,
      estadoCobro: "PENDIENTE",
      pagador: "DESTINATARIO",
    });
  });

  it("si paga remitente exige nombre y teléfono", () => {
    expect(
      validateParticularFields({
        destinatario: "Ana",
        telefono: "11",
        direccion: "Calle",
        precioServicio: 100,
        pagador: "REMITENTE",
      }),
    ).toEqual({ error: "Nombre del remitente es obligatorio" });

    expect(
      validateParticularFields({
        destinatario: "Ana",
        telefono: "11",
        direccion: "Calle",
        precioServicio: 100,
        pagador: "REMITENTE",
        remitenteNombre: "Juan",
        remitenteTelefono: "2299",
      }),
    ).toMatchObject({
      remitenteNombre: "Juan",
      remitenteTelefono: "2299",
    });
  });

  it("email y documento opcionales", () => {
    const r = validateParticularFields({
      destinatario: "Ana",
      telefono: "11",
      direccion: "Calle",
      precioServicio: 50,
      pagador: "DESTINATARIO",
    });
    expect(r).toMatchObject({
      email: null,
      documentoDestinatario: null,
    });
  });
});

describe("particulares — dinero y cobro", () => {
  it("normaliza precio sin float sucio", () => {
    expect(normalizePrecioServicio("100,5")).toEqual({
      ok: true,
      value: 100.5,
    });
    expect(normalizePrecioServicio(-1).ok).toBe(false);
  });

  it("transiciones de cobro válidas", () => {
    expect(canTransitionEstadoCobro("PENDIENTE", "COBRADO")).toBe(true);
    expect(canTransitionEstadoCobro("PENDIENTE", "ANULADO")).toBe(true);
    expect(canTransitionEstadoCobro("COBRADO", "REINTEGRADO")).toBe(true);
    expect(canTransitionEstadoCobro("COBRADO", "PENDIENTE")).toBe(false);
    expect(canTransitionEstadoCobro("ANULADO", "COBRADO")).toBe(false);
  });

  it("efectivo cobrado por chofer requiere rendición", () => {
    expect(
      computeRequiereRendicion({
        medioPago: "EFECTIVO",
        cobradoPorChofer: true,
      }),
    ).toBe(true);
    expect(
      computeRequiereRendicion({
        medioPago: "TRANSFERENCIA",
        cobradoPorChofer: true,
      }),
    ).toBe(false);
    expect(
      computeRequiereRendicion({
        medioPago: "EFECTIVO",
        cobradoPorChofer: false,
      }),
    ).toBe(false);
  });

  it("system key particulares", () => {
    expect(CLIENTE_SYSTEM_KEY_PARTICULARES).toBe("PARTICULARES");
  });
});

describe("CSV particular vs desconocido", () => {
  it("PARTICULAR es clave explícita; nombre inventado no lo es", () => {
    const key = (s: string) =>
      s
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .trim();
    expect(key("PARTICULAR")).toBe("particular");
    expect(key("Tienda Inventada")).not.toBe("particular");
  });
});
