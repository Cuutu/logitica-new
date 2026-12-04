import { describe, expect, it } from "vitest";
import { whatsappShareHref } from "@/components/acceso/whatsapp-link";
import {
  loginUrlConAviso,
  parseLoginAviso,
} from "@/components/acceso/login-url";
import { passwordResetEmail } from "@/lib/email/templates/password-reset";

describe("whatsappShareHref", () => {
  it("normaliza el teléfono como la app de chofer y precarga el texto", () => {
    const href = whatsappShareHref("11 6758-0091", "Hola! link: https://x/y?z=1");
    expect(href).toBe(
      `https://wa.me/5491167580091?text=${encodeURIComponent("Hola! link: https://x/y?z=1")}`,
    );
  });

  it("sin teléfono abre WhatsApp para elegir contacto", () => {
    expect(whatsappShareHref("", "hola")).toBe("https://wa.me/?text=hola");
    expect(whatsappShareHref(null, "hola")).toBe("https://wa.me/?text=hola");
  });
});

describe("login con aviso", () => {
  it("arma la URL con aviso y usuario precargado", () => {
    expect(loginUrlConAviso("password_actualizada", "vos@mail.com")).toBe(
      "/login?aviso=password_actualizada&usuario=vos%40mail.com",
    );
    expect(loginUrlConAviso("cuenta_creada")).toBe("/login?aviso=cuenta_creada");
  });

  it("ignora avisos desconocidos", () => {
    expect(parseLoginAviso("cuenta_creada")).toBe("cuenta_creada");
    expect(parseLoginAviso("<script>")).toBeNull();
    expect(parseLoginAviso(null)).toBeNull();
  });
});

describe("email de recuperar contraseña", () => {
  it("incluye el link, la vigencia y escapa el nombre", () => {
    const url = "https://tukit.app/recuperar/abc_DEF-123";
    const mail = passwordResetEmail({
      nombre: "<b>Juan</b>",
      resetUrl: url,
      vigencia: "1 hora",
    });
    expect(mail.subject).toMatch(/contraseña/i);
    expect(mail.html).toContain(url);
    expect(mail.html).toContain("1 hora");
    expect(mail.html).not.toContain("<b>Juan</b>");
    expect(mail.html).toContain("&lt;b&gt;Juan&lt;/b&gt;");
    expect(mail.text).toContain(url);
  });
});
