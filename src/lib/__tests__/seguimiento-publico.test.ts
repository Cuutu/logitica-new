import { describe, expect, it } from "vitest";
import {
  esEstadoFinalSeguimiento,
  eventosPublicos,
  motivoFallidoPublico,
  ultimaActualizacion,
} from "@/lib/seguimiento-publico";
import {
  buildTiendaPublica,
  fallidoDetalleConTienda,
} from "@/lib/seguimiento-tienda";

const d = (iso: string) => new Date(iso);

describe("motivoFallidoPublico", () => {
  it("muestra solo motivos predefinidos", () => {
    expect(motivoFallidoPublico("Nadie en el domicilio")).toBe("Nadie en el domicilio");
    expect(motivoFallidoPublico("dirección incorrecta")).toBe("Dirección incorrecta");
  });

  it("descarta el comentario libre del chofer después del motivo", () => {
    expect(
      motivoFallidoPublico("Nadie en el domicilio. El vecino dijo que vuelve tarde"),
    ).toBe("Nadie en el domicilio");
  });

  it("no muestra texto libre ni 'Otro'", () => {
    expect(motivoFallidoPublico("El perro me mordió")).toBeNull();
    expect(motivoFallidoPublico("Otro")).toBeNull();
    expect(motivoFallidoPublico("Nadie en el domicilio y además X")).toBeNull();
    expect(motivoFallidoPublico(null)).toBeNull();
  });
});

describe("eventosPublicos", () => {
  const eventos = [
    { id: "e1", estado: "ASIGNADO" as const, nota: "Asignado a Juan Pérez", createdAt: d("2026-12-04T10:00:00Z") },
    { id: "e2", estado: "PENDIENTE" as const, nota: "Actualizado por operador", createdAt: d("2026-12-04T10:30:00Z") },
    { id: "e3", estado: "ASIGNADO" as const, nota: "Asignado a Pedro", createdAt: d("2026-12-04T11:00:00Z") },
    { id: "e4", estado: "EN_CAMINO" as const, nota: "Salió a repartir · ETA 14:10", createdAt: d("2026-12-04T12:00:00Z") },
    { id: "e5", estado: "EN_CAMINO" as const, nota: "Actualizado por operador", createdAt: d("2026-12-04T12:05:00Z") },
    { id: "e6", estado: "FALLIDO" as const, nota: "Nadie en el domicilio. Llamé 3 veces", createdAt: d("2026-12-04T15:00:00Z") },
  ];

  it("no filtra ninguna nota interna", () => {
    const out = JSON.stringify(eventosPublicos(eventos, d("2026-12-04T09:00:00Z")));
    expect(out).not.toContain("Juan");
    expect(out).not.toContain("Pedro");
    expect(out).not.toContain("operador");
    expect(out).not.toContain("ETA");
    expect(out).not.toContain("Llamé");
    expect(out).not.toContain("nota");
  });

  it("usa textos para el destinatario, del más nuevo al más viejo, sin repetidos seguidos", () => {
    const out = eventosPublicos(eventos, d("2026-12-04T09:00:00Z"));
    expect(out.map((e) => e.titulo)).toEqual([
      "No se pudo entregar",
      "En camino",
      "Asignado a ruta",
      "En preparación",
      "Asignado a ruta",
      "Pedido recibido",
    ]);
    expect(out[0]!.detalle).toBe("Nadie en el domicilio");
    expect(out.every((e) => e.titulo !== "No asignado")).toBe(true);
  });

  it("si el primer evento es PENDIENTE no agrega 'recibido' sintético", () => {
    const out = eventosPublicos(
      [{ id: "p", estado: "PENDIENTE", nota: "x", createdAt: d("2026-12-04T10:00:00Z") }],
      d("2026-12-04T09:00:00Z"),
    );
    expect(out).toHaveLength(1);
    expect(out[0]!.titulo).toBe("Pedido recibido");
  });
});

describe("estado final y última actualización", () => {
  it("ENTREGADO, FALLIDO y CANCELADO son finales", () => {
    expect(esEstadoFinalSeguimiento("ENTREGADO")).toBe(true);
    expect(esEstadoFinalSeguimiento("FALLIDO")).toBe(true);
    expect(esEstadoFinalSeguimiento("CANCELADO")).toBe(true);
    expect(esEstadoFinalSeguimiento("EN_CAMINO")).toBe(false);
    expect(esEstadoFinalSeguimiento("REPROGRAMADO")).toBe(false);
  });

  it("toma el dato real más reciente, no la hora actual", () => {
    const base = d("2026-12-04T10:00:00Z");
    expect(
      ultimaActualizacion([d("2026-12-04T11:00:00Z"), null, d("2026-12-04T10:30:00Z")], base).toISOString(),
    ).toBe("2026-12-04T11:00:00.000Z");
    expect(ultimaActualizacion([], base)).toBe(base);
  });
});

describe("buildTiendaPublica", () => {
  const CONTACTO_VISIBLE = {
    seguimientoMostrarWhatsapp: true,
    seguimientoMostrarTelefono: true,
    seguimientoMostrarEmail: true,
  };

  it("arma nombre, logo y contactos de la tienda", () => {
    const t = buildTiendaPublica({
      nombre: " Tienda Demo ",
      logoUrl: "https://blob.example/logo.png",
      telefono: "11 5555-1234",
      email: "ventas@demo.com",
      systemKey: null,
      ...CONTACTO_VISIBLE,
    });
    expect(t).toMatchObject({
      nombre: "Tienda Demo",
      logoUrl: "https://blob.example/logo.png",
      whatsappUrl: "https://wa.me/5491155551234",
      telUrl: "tel:1155551234",
      mailtoUrl: "mailto:ventas@demo.com",
    });
  });

  it("sin tienda para envíos particulares o clientes internos", () => {
    expect(buildTiendaPublica({ nombre: "Particulares", systemKey: "PARTICULARES" })).toBeNull();
    expect(buildTiendaPublica({ nombre: "Tienda" }, "PARTICULAR")).toBeNull();
    expect(buildTiendaPublica(null)).toBeNull();
  });

  it("por defecto no muestra ningún contacto", () => {
    const t = buildTiendaPublica({
      nombre: "Tienda Demo",
      telefono: "11 5555-1234",
      email: "ventas@demo.com",
    });
    expect(t).toMatchObject({
      nombre: "Tienda Demo",
      telefono: null,
      email: null,
      whatsappUrl: null,
      telUrl: null,
      mailtoUrl: null,
    });
  });

  it("muestra solo lo que la tienda eligió", () => {
    const base = {
      nombre: "Tienda Demo",
      telefono: "11 5555-1234",
      email: "ventas@demo.com",
    };
    expect(
      buildTiendaPublica({ ...base, seguimientoMostrarWhatsapp: true }),
    ).toMatchObject({
      whatsappUrl: "https://wa.me/5491155551234",
      telUrl: null,
      telefono: "11 5555-1234",
      email: null,
    });
    expect(
      buildTiendaPublica({ ...base, seguimientoMostrarEmail: true }),
    ).toMatchObject({
      whatsappUrl: null,
      telUrl: null,
      telefono: null,
      mailtoUrl: "mailto:ventas@demo.com",
    });
  });

  it("descarta email inválido y logo no https", () => {
    const t = buildTiendaPublica({
      nombre: "T",
      email: "no-es-mail",
      logoUrl: "javascript:alert(1)",
      ...CONTACTO_VISIBLE,
    });
    expect(t?.mailtoUrl).toBeNull();
    expect(t?.logoUrl).toBeNull();
    expect(t?.whatsappUrl).toBeNull();
  });

  it("FALLIDO nombra a la tienda", () => {
    expect(fallidoDetalleConTienda({ nombre: "Tienda Demo" })).toContain(
      "Tienda Demo te va a contactar",
    );
    expect(fallidoDetalleConTienda(null)).not.toContain("tienda");
  });
});
