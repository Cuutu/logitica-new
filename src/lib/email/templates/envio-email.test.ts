import { describe, expect, it } from "vitest";
import { clienteMarcaEnvioFallidoEmail } from "@/lib/email/templates/cliente-marca";
import {
  envioEnCaminoEmail,
  envioEntregadoEmail,
  envioFallidoEmail,
  envioRecibidoEmail,
} from "@/lib/email/templates/envio";
import { formatVentana } from "@/lib/email/templates/utils";

const ctx = {
  nombre: "Franco",
  codigo: "MYOUP7QY",
  direccion: "Muñiz 1915, CABA",
  trackingUrl: "https://tukit.app/seguimiento/MYOUP7QY",
  choferNombre: "Jose",
  ventanaDesde: new Date("2026-07-23T14:00:00"),
  ventanaHasta: new Date("2026-07-23T18:00:00"),
  createdAt: new Date("2026-07-23T10:00:00"),
  enviadoAt: new Date("2026-07-23T16:30:00"),
  entregadoAt: new Date("2026-07-23T18:45:00"),
};

describe("emails transaccionales envío", () => {
  it("usa wordmark textual sin PNG ni barra de progreso", () => {
    const { html } = envioRecibidoEmail(ctx);
    expect(html).toContain("tukit</span><span");
    expect(html).toContain(".app</span>");
    expect(html).not.toContain("tukit-wordmark.png");
    expect(html).not.toContain("Tu logística");
    expect(html).not.toContain("Asignado");
    expect(html).not.toContain("progressStepper");
  });

  it("confirmado oculta repartidor y ventana vacía", () => {
    const { html } = envioRecibidoEmail({
      ...ctx,
      choferNombre: null,
      ventanaDesde: null,
      ventanaHasta: null,
    });
    expect(html).not.toContain("Repartidor");
    expect(html).not.toContain("Entrega estimada");
    expect(html).toContain("ENVÍO CONFIRMADO");
    expect(html).toContain("Seguir envío");
  });

  it("en camino usa verde, no amarillo", () => {
    const { html } = envioEnCaminoEmail(ctx);
    expect(html).toContain("#ECFDF5");
    expect(html).not.toContain("#FFFBEB");
    expect(html).toContain("EN CAMINO");
  });

  it("entregado muestra CTA correcto", () => {
    const { html } = envioEntregadoEmail(ctx);
    expect(html).toContain("Ver detalles del envío");
    expect(html).toContain("¡Tu envío fue entregado!");
  });

  it("fallido muestra motivo una sola vez en datos", () => {
    const { html } = envioFallidoEmail({
      ...ctx,
      entregadoAt: null,
      motivo: "No había nadie",
    });
    const count = html.split("No había nadie").length - 1;
    expect(count).toBe(1);
    expect(html).toContain("próximos pasos");
  });

  it("fallido sin motivo no inventa texto", () => {
    const { html, text } = envioFallidoEmail({
      ...ctx,
      entregadoAt: null,
      fallidoAt: new Date("2026-07-23T17:00:00"),
    });
    expect(html).not.toContain("Motivo</div>");
    expect(text).not.toContain("Motivo:");
  });

  it("tienda fallido operativo sin saludo largo", () => {
    const { html, text } = clienteMarcaEnvioFallidoEmail({
      clienteNombre: "Tienda Demo",
      destinatario: "Cliente",
      codigo: "ABC123",
      direccion: "Calle 1",
      portalUrl: "https://tukit.app/cliente",
      motivo: "Ausente",
      intentoAt: new Date("2026-07-23T17:00:00"),
      choferNombre: "Jose",
    });
    expect(html).toContain("necesita revisión");
    expect(html).toContain("Ver en el portal");
    expect(html).not.toContain("Hola Tienda Demo");
    expect(text).not.toContain("Hola Tienda Demo");
  });

  it("formato ventana breve 24h", () => {
    const v = formatVentana(
      new Date("2026-07-23T14:00:00"),
      new Date("2026-07-23T18:00:00"),
    );
    expect(v).toMatch(/14:00/);
    expect(v).toMatch(/18:00/);
    expect(v).not.toContain("p. m.");
    expect(v).not.toContain(" hs");
  });

  it("dirección larga no rompe layout", () => {
    const longDir =
      "Av. del Libertador 14730, Torre B, Piso 14, Departamento 1402, Vicente López, Buenos Aires, Argentina";
    const { html } = envioRecibidoEmail({ ...ctx, direccion: longDir });
    expect(html).toContain(escapeHtml(longDir));
    expect(html).not.toContain("undefined");
  });
});

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
