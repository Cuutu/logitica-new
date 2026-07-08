import {
  C,
  detailItem,
  premiumShell,
  primaryButton,
  statusBadge,
} from "@/lib/email/templates/shell";
import { escapeHtml } from "@/lib/email/templates/utils";

export function portalInviteEmail(input: {
  nombre: string;
  clienteNombre: string;
  email: string;
  password: string;
  loginUrl: string;
}) {
  const html = premiumShell({
    preheader: `Acceso al portal de ${input.clienteNombre}`,
    title: "Invitación al portal",
    statusLabel: "Portal",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    trackingUrl: input.loginUrl,
    bodyHtml: `
      ${statusBadge("Portal cliente", C.primary, C.primaryLight)}
      <h1 style="margin:20px 0 8px;font-family:Inter,sans-serif;font-size:26px;font-weight:700;">Hola ${escapeHtml(input.nombre)}</h1>
      <p style="margin:0 0 24px;font-family:Inter,sans-serif;font-size:15px;color:${C.muted};line-height:1.6;">Acceso al portal de <strong>${escapeHtml(input.clienteNombre)}</strong>.</p>
      ${detailItem("mail", "Email", escapeHtml(input.email))}
      ${detailItem("shield", "Contraseña temporal", `<span style="font-family:ui-monospace,monospace;">${escapeHtml(input.password)}</span>`)}
      ${primaryButton(input.loginUrl, "Ingresar al portal", "check")}
    `,
  });

  const text = [
    `Hola ${input.nombre},`,
    `Portal: ${input.loginUrl}`,
    `Email: ${input.email}`,
    `Contraseña: ${input.password}`,
  ].join("\n");

  return { subject: `Acceso al portal — ${input.clienteNombre}`, html, text };
}

export function portalPasswordResetEmail(input: {
  nombre: string;
  email: string;
  password: string;
  loginUrl: string;
}) {
  const html = premiumShell({
    preheader: "Contraseña restablecida",
    title: "Nueva contraseña",
    statusLabel: "Seguridad",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    trackingUrl: input.loginUrl,
    bodyHtml: `
      <h1 style="margin:0 0 8px;font-family:Inter,sans-serif;font-size:26px;font-weight:700;">Hola ${escapeHtml(input.nombre)}</h1>
      <p style="margin:0 0 24px;font-family:Inter,sans-serif;font-size:15px;color:${C.muted};">Tu contraseña fue restablecida.</p>
      ${detailItem("mail", "Email", escapeHtml(input.email))}
      ${detailItem("shield", "Nueva contraseña", `<span style="font-family:ui-monospace,monospace;">${escapeHtml(input.password)}</span>`)}
      ${primaryButton(input.loginUrl, "Ingresar al portal", "check")}
    `,
  });

  const text = [
    `Hola ${input.nombre},`,
    `Ingresá: ${input.loginUrl}`,
    `Contraseña: ${input.password}`,
  ].join("\n");

  return { subject: "Nueva contraseña — Portal Reparto", html, text };
}
