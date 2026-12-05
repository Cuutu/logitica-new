import { describe, expect, it } from "vitest";
import {
  envioFallidoEmail,
  envioProximoEmail,
  envioRecibidoEmail,
} from "@/lib/email/templates/envio";

const ctx = {
  nombre: "Franco",
  codigo: "MYOUP7QY",
  direccion: "Muñiz 1915, CABA",
  trackingUrl: "https://tukit.app/seguimiento/MYOUP7QY",
  tiendaNombre: "Tienda Demo",
  tiendaTelefono: "11 5555-1234",
  tiendaEmail: "ventas@demo.com",
  ventanaDesde: new Date("2026-07-23T14:00:00-03:00"),
  ventanaHasta: new Date("2026-07-23T18:00:00-03:00"),
};

describe("emails al destinatario nombran a la tienda", () => {
  it("confirmado: asunto y cuerpo con la tienda", () => {
    const { subject, html, text } = envioRecibidoEmail(ctx);
    expect(subject).toContain("Tienda Demo");
    expect(html).toContain("tu pedido de");
    expect(html).toContain("Tienda Demo");
    expect(text).toContain("Tienda: Tienda Demo");
  });

  it("sin tienda (particular) no inventa nada", () => {
    const { subject, html } = envioRecibidoEmail({ ...ctx, tiendaNombre: null });
    expect(subject).not.toContain("Tienda");
    expect(html).not.toContain("tu pedido de");
  });

  it("fallido: la tienda te va a contactar + contacto", () => {
    const { html, text } = envioFallidoEmail({ ...ctx, motivo: "Nadie en el domicilio" });
    expect(html).toContain("te va a contactar");
    expect(html).toContain("Contacto de la tienda");
    expect(text).toContain("11 5555-1234 · ventas@demo.com");
  });

  it("aviso de cercanía: próxima entrega o cuántas faltan", () => {
    const proxima = envioProximoEmail({ ...ctx, enviosAntes: 0 });
    expect(proxima.subject).toMatch(/^Tu pedido está cerca/);
    expect(proxima.html).toContain("ESTÁ CERCA");
    expect(proxima.html).toContain("sos la próxima entrega");
    expect(proxima.html).toContain("Entrega estimada");

    const dos = envioProximoEmail({ ...ctx, enviosAntes: 2 });
    expect(dos.html).toContain("2 entregas antes de la tuya");
    expect(dos.text).toContain("2 entregas antes de la tuya");
  });
});
