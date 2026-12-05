import { brandName } from "@/lib/email/config";
import { escapeHtml } from "@/lib/email/templates/utils";

export const TC = {
  bg: "#F4F6F8",
  card: "#FFFFFF",
  border: "#E5E7EB",
  text: "#111827",
  muted: "#6B7280",
  faint: "#9CA3AF",
  surface: "#F9FAFB",
  btn: "#10B981",
  font: "Arial, Helvetica, sans-serif",
  radius: "16px",
};

export type MessageVariant =
  | "confirmado"
  | "en_camino"
  | "proximo"
  | "entregado"
  | "fallido";

const MESSAGE_STYLE: Record<
  MessageVariant,
  { bg: string; accent: string; icon: string }
> = {
  confirmado: { bg: "#EFF6FF", accent: "#2563EB", icon: "i" },
  en_camino: { bg: "#ECFDF5", accent: "#059669", icon: "&#8594;" },
  proximo: { bg: "#ECFDF5", accent: "#059669", icon: "&#9873;" },
  entregado: { bg: "#ECFDF5", accent: "#059669", icon: "&#10003;" },
  fallido: { bg: "#FEF2F2", accent: "#DC2626", icon: "&#215;" },
};

function emailHead(title: string) {
  return `<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta http-equiv="X-UA-Compatible" content="IE=edge"/>
  <meta name="color-scheme" content="light"/>
  <meta name="supported-color-schemes" content="light"/>
  <title>${escapeHtml(title)}</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <style>
    body, table, td, p, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }
    @media only screen and (max-width: 600px) {
      .shell-pad { padding: 12px !important; }
      .card-inner { padding: 20px 16px !important; }
      .stack { display: block !important; width: 100% !important; max-width: 100% !important; }
      .stack-border { border-left: 0 !important; border-top: 1px solid ${TC.border} !important; }
      .title-lg { font-size: 22px !important; }
      .btn-cell { text-align: center !important; }
      .btn-link { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
    }
  </style>
</head>`;
}

function brandHeader() {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;border:0;">
  <tr><td style="padding:0 0 16px;border:0;border-bottom:1px solid ${TC.border};font-family:${TC.font};font-size:24px;line-height:1.2;">
    <span style="font-weight:700;color:${TC.text};">tukit</span><span style="font-weight:600;color:${TC.btn};">.app</span>
  </td></tr>
</table>`;
}

function iconCircle(variant: MessageVariant) {
  const s = MESSAGE_STYLE[variant];
  return `<table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 14px;border:0;">
  <tr><td width="44" height="44" align="center" valign="middle" style="width:44px;height:44px;background:${s.accent};border-radius:50%;font-family:${TC.font};font-size:20px;font-weight:700;line-height:44px;color:#ffffff;">${s.icon}</td></tr>
</table>`;
}

export function messageBlock(input: {
  variant: MessageVariant;
  label: string;
  title: string;
  messageHtml: string;
}) {
  const s = MESSAGE_STYLE[input.variant];
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;border:0;">
  <tr><td align="center" style="background:${s.bg};border-radius:12px;padding:28px 20px;border:0;">
    ${iconCircle(input.variant)}
    <div style="font-family:${TC.font};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${s.accent};margin:0 0 8px;">${escapeHtml(input.label)}</div>
    <div class="title-lg" style="font-family:${TC.font};font-size:25px;font-weight:700;line-height:1.25;color:${TC.text};margin:0 0 10px;">${escapeHtml(input.title)}</div>
    <div style="font-family:${TC.font};font-size:15px;line-height:1.6;color:${TC.muted};margin:0;max-width:480px;">${input.messageHtml}</div>
  </td></tr>
</table>`;
}

export type InfoRow = {
  label: string;
  valueHtml: string;
  fullWidth?: boolean;
  hideIfEmpty?: boolean;
};

function infoCell(row: InfoRow, opts: { borderTop: boolean; borderLeft: boolean }) {
  const borders = [
    opts.borderTop ? `border-top:1px solid ${TC.border};` : "",
    opts.borderLeft ? `border-left:1px solid ${TC.border};` : "",
  ].join("");
  return `<td class="${opts.borderLeft ? "stack stack-border" : "stack"}" width="50%" valign="top" style="width:50%;padding:12px 16px;${borders}font-family:${TC.font};">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${TC.faint};margin:0 0 4px;">${escapeHtml(row.label)}</div>
    <div style="font-size:15px;font-weight:600;line-height:1.45;color:${TC.text};">${row.valueHtml}</div>
  </td>`;
}

export function infoSection(rows: InfoRow[]) {
  const visible = rows.filter((r) => !r.hideIfEmpty || r.valueHtml.trim());
  if (visible.length === 0) return "";

  const half = visible.filter((r) => !r.fullWidth);
  const full = visible.filter((r) => r.fullWidth);

  const tableRows: string[] = [];
  for (let i = 0; i < half.length; i += 2) {
    const left = half[i]!;
    const right = half[i + 1];
    const borderTop = tableRows.length > 0;
    if (right) {
      tableRows.push(
        `<tr>${infoCell(left, { borderTop, borderLeft: false })}${infoCell(right, { borderTop, borderLeft: true })}</tr>`,
      );
    } else {
      tableRows.push(
        `<tr><td class="stack" colspan="2" valign="top" style="padding:12px 16px;${borderTop ? `border-top:1px solid ${TC.border};` : ""}font-family:${TC.font};">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${TC.faint};margin:0 0 4px;">${escapeHtml(left.label)}</div>
          <div style="font-size:15px;font-weight:600;line-height:1.45;color:${TC.text};">${left.valueHtml}</div>
        </td></tr>`,
      );
    }
  }

  for (const row of full) {
    const borderTop = tableRows.length > 0;
    tableRows.push(
      `<tr><td colspan="2" valign="top" style="padding:12px 16px;${borderTop ? `border-top:1px solid ${TC.border};` : ""}font-family:${TC.font};">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${TC.faint};margin:0 0 4px;">${escapeHtml(row.label)}</div>
        <div style="font-size:15px;font-weight:600;line-height:1.45;color:${TC.text};">${row.valueHtml}</div>
      </td></tr>`,
    );
  }

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;background:${TC.surface};border-radius:12px;border:0;">
    ${tableRows.join("")}
  </table>`;
}

export function primaryButton(href: string, label: string) {
  if (!href?.trim()) return "";
  return `<!--[if mso]>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="border:0;">
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${escapeHtml(href)}" style="height:48px;v-text-anchor:middle;width:220px;" arcsize="13%" strokecolor="${TC.btn}" fillcolor="${TC.btn}">
<w:anchorlock/><center style="color:#ffffff;font-family:${TC.font};font-size:15px;font-weight:600;">${escapeHtml(label)}</center>
</v:roundrect>
</td></tr></table>
<![endif]-->
<!--[if !mso]><!-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0;border:0;">
  <tr><td class="btn-cell" align="center" style="text-align:center;border:0;">
    <a href="${escapeHtml(href)}" class="btn-link" style="display:inline-block;padding:14px 28px;background:${TC.btn};border-radius:8px;font-family:${TC.font};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;line-height:1.2;">${escapeHtml(label)}</a>
  </td></tr>
</table>
<!--<![endif]-->`;
}

export type TransactionalShellInput = {
  preheader: string;
  title: string;
  bodyHtml: string;
};

export function transactionalShell(input: TransactionalShellInput) {
  const brand = brandName();
  const year = new Date().getFullYear();
  const supportUrl = "https://tukit.app/contacto";

  return `<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
${emailHead(input.title)}
<body style="margin:0;padding:0;border:0;background:${TC.bg};font-family:${TC.font};color:${TC.text};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(input.preheader)}&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${TC.bg};border:0;">
    <tr><td align="center" class="shell-pad" style="padding:24px 16px;border:0;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;border:0;">

        <tr><td style="background:${TC.card};border:1px solid ${TC.border};border-radius:${TC.radius};border-collapse:separate;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr><td class="card-inner" style="padding:24px 24px 28px;border:0;">
              ${brandHeader()}
              ${input.bodyHtml}
            </td></tr>
          </table>
        </td></tr>

        <tr><td align="center" style="padding:16px 8px 0;font-family:${TC.font};font-size:12px;line-height:1.5;color:${TC.faint};border:0;">
          ¿Necesitás ayuda? <a href="${escapeHtml(supportUrl)}" style="color:${TC.btn};text-decoration:none;">Contactar soporte</a><br/>
          © ${year} ${escapeHtml(brand)}
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
