import {
  TC,
  messageBlock,
  primaryButton,
  transactionalShell,
} from "@/lib/email/templates/transactional-shell";
import { escapeHtml } from "@/lib/email/templates/utils";

export function passwordResetEmail(input: {
  nombre: string;
  resetUrl: string;
  /** Texto de vigencia, ej. "1 hora". */
  vigencia: string;
}) {
  const nombre = input.nombre.trim();
  const saludo = nombre
    ? `Hola <strong style="color:${TC.text};font-weight:600;">${escapeHtml(nombre)}</strong>, recibimos un pedido para cambiar tu contraseña.`
    : "Recibimos un pedido para cambiar tu contraseña.";

  const bodyHtml = `
    ${messageBlock({
      variant: "confirmado",
      label: "SEGURIDAD",
      title: "Elegí una contraseña nueva",
      messageHtml: `${saludo} Tocá el botón para elegir una nueva. El link vence en ${escapeHtml(input.vigencia)} y sirve una sola vez.`,
    })}
    ${primaryButton(input.resetUrl, "Cambiar contraseña")}
    <p style="margin:24px 0 0;font-family:${TC.font};font-size:13px;line-height:1.6;color:${TC.muted};">
      Si el botón no funciona, copiá y pegá este link en tu navegador:<br/>
      <a href="${escapeHtml(input.resetUrl)}" style="color:${TC.btn};word-break:break-all;">${escapeHtml(input.resetUrl)}</a>
    </p>
    <p style="margin:16px 0 0;font-family:${TC.font};font-size:13px;line-height:1.6;color:${TC.faint};">
      Si no pediste este cambio, ignorá este email: tu contraseña sigue siendo la misma.
    </p>
  `;

  const html = transactionalShell({
    preheader: `Link para cambiar tu contraseña (vence en ${input.vigencia})`,
    title: "Cambiar contraseña",
    bodyHtml,
  });

  const text = [
    nombre ? `Hola ${nombre},` : "Hola,",
    "",
    "Recibimos un pedido para cambiar tu contraseña de tukit.app.",
    `Entrá a este link para elegir una nueva (vence en ${input.vigencia}, sirve una sola vez):`,
    input.resetUrl,
    "",
    "Si no pediste este cambio, ignorá este email: tu contraseña sigue siendo la misma.",
  ].join("\n");

  return { subject: "Cambiá tu contraseña — tukit.app", html, text };
}
