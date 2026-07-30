import { brandName } from "@/lib/email/config";
import { logoMark } from "@/lib/email/templates/icons";

/** Paleta alineada a seguimiento tukit.app */
export const C = {
  signal: "#05BA75",
  signalSoft: "rgba(5,186,117,0.14)",
  signalBorder: "rgba(5,186,117,0.28)",
  /** @deprecated use signal */
  primary: "#05BA75",
  /** @deprecated use signalSoft */
  primaryLight: "rgba(5,186,117,0.14)",
  bg: "#0b1411",
  card: "#121f1a",
  text: "#ecfdf5",
  muted: "rgba(236,253,245,0.55)",
  faint: "rgba(236,253,245,0.32)",
  border: "rgba(255,255,255,0.08)",
  white: "#ffffff",
  amber: "#FBBF24",
  amberSoft: "rgba(251,191,36,0.12)",
  red: "#F87171",
  redSoft: "rgba(248,113,113,0.12)",
  redBorder: "rgba(248,113,113,0.28)",
  radius: "20px",
};

type ShellInput = {
  preheader: string;
  title: string;
  statusLabel: string;
  statusColor: string;
  statusBg: string;
  bodyHtml: string;
  trackingUrl: string;
};

function emailHead(title: string) {
  return `<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="color-scheme" content="light dark"/>
  <meta name="supported-color-schemes" content="light dark"/>
  <title>${title}</title>
  <style>
    @media only screen and (max-width: 480px) {
      .shell-pad { padding: 20px 12px 28px !important; }
      .card-pad { padding: 22px 18px !important; }
    }
    .cta:hover { background-color: #04a868 !important; }
  </style>
</head>`;
}

export function statusBadge(label: string, color: string, bg: string) {
  return `<span style="display:inline-block;padding:5px 10px;border-radius:999px;background:${bg};border:1px solid ${color}33;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:10px;font-weight:700;color:${color};letter-spacing:0.12em;text-transform:uppercase;">${label}</span>`;
}

export function primaryButton(href: string, label: string) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0 0;">
  <tr><td align="center">
    <a href="${href}" class="cta" style="display:block;box-sizing:border-box;width:100%;padding:14px 20px;background:${C.signal};color:#04150f;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:15px;font-weight:700;text-decoration:none;border-radius:14px;text-align:center;">${label}</a>
  </td></tr>
</table>`;
}

export function detailItem(icon: string, label: string, value: string, valueColor = C.text) {
  void icon;
  return `<div style="margin-bottom:14px;font-family:Inter,sans-serif;">
    <div style="font-size:10px;font-weight:600;color:${C.faint};letter-spacing:0.06em;text-transform:uppercase;margin-bottom:4px;">${label}</div>
    <div style="font-size:14px;font-weight:600;color:${valueColor};line-height:1.45;">${value}</div>
  </div>`;
}

/** Shell compacto — una pantalla, estilo seguimiento. */
export function premiumShell(input: ShellInput) {
  const brand = brandName();
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="es">
${emailHead(input.title)}
<body style="margin:0;padding:0;background:${C.bg};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${C.text};-webkit-font-smoothing:antialiased;">
  <span style="display:none!important;max-height:0;overflow:hidden;opacity:0;">${input.preheader}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.bg};">
    <tr><td align="center" class="shell-pad" style="padding:24px 16px 32px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:420px;">

        <tr><td style="padding-bottom:16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="middle">
              <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                <td valign="middle">${logoMark(32)}</td>
                <td valign="middle" style="padding-left:10px;">
                  <div style="font-size:15px;font-weight:700;color:${C.text};letter-spacing:-0.02em;">${brand}</div>
                </td>
              </tr></table>
            </td>
            <td align="right" valign="middle">${statusBadge(input.statusLabel, input.statusColor, input.statusBg)}</td>
          </tr></table>
        </td></tr>

        <tr><td style="background:${C.card};border:1px solid ${C.signalBorder};border-radius:${C.radius};overflow:hidden;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr><td class="card-pad" style="padding:24px 22px;">${input.bodyHtml}</td></tr>
          </table>
        </td></tr>

        <tr><td align="center" style="padding:18px 8px 0;font-family:Inter,sans-serif;font-size:11px;line-height:1.6;color:${C.faint};">
          <a href="${input.trackingUrl}" style="color:${C.signal};text-decoration:none;font-weight:600;">Seguir envío</a>
          <span style="color:${C.border};"> · </span>
          <span>© ${year} ${brand}</span>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
