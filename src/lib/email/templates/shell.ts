import { appUrl, brandName } from "@/lib/email/config";
import { iconSvg, logoMark } from "@/lib/email/templates/icons";

export const C = {
  primary: "#166534",
  primaryHover: "#15803D",
  primaryLight: "#DCFCE7",
  primarySoft: "#F0FDF4",
  bg: "#F8FAFC",
  text: "#111827",
  muted: "#6B7280",
  border: "#E5E7EB",
  white: "#FFFFFF",
  amber: "#F59E0B",
  amberSoft: "#FFFBEB",
  red: "#DC2626",
  redSoft: "#FEF2F2",
  shadow: "0 4px 20px rgba(0,0,0,0.04)",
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
  <meta name="color-scheme" content="light"/>
  <meta name="supported-color-schemes" content="light"/>
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"/>
  <style>
    @media only screen and (max-width: 560px) {
      .stack { display:block !important; width:100% !important; }
      .hero-title { font-size:26px !important; }
      .eta-time { font-size:28px !important; }
      .timeline-cell { display:block !important; width:100% !important; padding:8px 0 !important; }
      .footer-col { display:block !important; width:100% !important; padding:12px 0 !important; }
      .hide-mobile { display:none !important; }
    }
    .btn-primary:hover { background-color:${C.primaryHover} !important; }
    .btn-secondary:hover { background-color:#F3F4F6 !important; }
    .card-hover:hover { box-shadow:0 8px 28px rgba(0,0,0,0.06) !important; }
  </style>
</head>`;
}

export function statusBadge(label: string, color: string, bg: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0"><tr>
    <td style="padding:8px 14px;background:${bg};border-radius:999px;border:1px solid ${color}22;">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="width:8px;height:8px;background:${color};border-radius:50%;"></td>
        <td style="padding-left:8px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:11px;font-weight:700;color:${color};letter-spacing:0.08em;text-transform:uppercase;">${label}</td>
      </tr></table>
    </td>
  </tr></table>`;
}

export function primaryButton(href: string, label: string, iconName = "truck") {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0;">
  <tr><td align="center" style="padding:4px 0;">
    <a href="${href}" class="btn-primary" style="display:block;width:100%;max-width:100%;box-sizing:border-box;padding:18px 28px;background:${C.primary};color:#fff;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:16px;font-weight:600;text-decoration:none;border-radius:14px;text-align:center;">
      <span style="display:inline-block;vertical-align:middle;margin-right:10px;">${iconSvg(iconName, 20, "#ffffff")}</span>
      <span style="display:inline-block;vertical-align:middle;">${label}</span>
      <span style="display:inline-block;vertical-align:middle;margin-left:8px;">${iconSvg("arrow", 18, "#ffffff")}</span>
    </a>
  </td></tr>
</table>`;
}

export function secondaryButton(href: string, label: string) {
  return `<a href="${href}" class="btn-secondary" style="display:inline-block;padding:10px 18px;background:${C.white};color:${C.primary};font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:13px;font-weight:600;text-decoration:none;border-radius:10px;border:1px solid ${C.border};">${label}</a>`;
}

export function detailItem(icon: string, label: string, value: string, valueColor = C.text) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
  <tr>
    <td width="40" valign="top" style="padding-top:2px;">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr><td align="center" valign="middle" style="width:36px;height:36px;background:${C.bg};border-radius:10px;border:1px solid ${C.border};">
        ${iconSvg(icon, 18, C.primary)}
      </td></tr></table>
    </td>
    <td valign="top" style="padding-left:14px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;">
      <div style="font-size:12px;font-weight:500;color:${C.muted};margin-bottom:4px;">${label}</div>
      <div style="font-size:15px;font-weight:600;color:${valueColor};line-height:1.4;">${value}</div>
    </td>
  </tr>
</table>`;
}

export function premiumShell(input: ShellInput) {
  const brand = brandName();
  const base = appUrl();
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="es">
${emailHead(input.title)}
<body style="margin:0;padding:0;background:${C.bg};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${C.text};-webkit-font-smoothing:antialiased;">
  <span style="display:none!important;max-height:0;overflow:hidden;opacity:0;">${input.preheader}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${C.bg};">
    <tr><td align="center" style="padding:32px 16px 48px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;">

        <!-- HEADER -->
        <tr><td style="padding-bottom:28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td valign="middle">
                <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                  <td valign="middle">${logoMark(40)}</td>
                  <td valign="middle" style="padding-left:14px;">
                    <div style="font-size:18px;font-weight:700;color:${C.text};letter-spacing:-0.02em;">${brand}</div>
                    <div style="font-size:12px;font-weight:500;color:${C.muted};margin-top:2px;">Operación logística</div>
                  </td>
                </tr></table>
              </td>
              <td align="right" valign="middle">${statusBadge(input.statusLabel, input.statusColor, input.statusBg)}</td>
            </tr>
          </table>
        </td></tr>

        <!-- BODY CARD -->
        <tr><td style="background:${C.white};border-radius:${C.radius};border:1px solid ${C.border};box-shadow:${C.shadow};overflow:hidden;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr><td style="padding:36px 32px 40px;">${input.bodyHtml}</td></tr>
          </table>
        </td></tr>

        <!-- FOOTER -->
        <tr><td style="padding:36px 8px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td class="footer-col" width="33%" valign="top" style="padding:0 8px;font-family:Inter,sans-serif;">
                <div style="font-size:13px;font-weight:600;color:${C.text};margin-bottom:12px;">¿Necesitás ayuda?</div>
                <div style="font-size:12px;line-height:2.2;color:${C.muted};">
                  <div>Chat en línea</div>
                  <div>WhatsApp</div>
                  <div>Email de soporte</div>
                </div>
              </td>
              <td class="footer-col" width="33%" valign="top" style="padding:0 8px;font-family:Inter,sans-serif;">
                <div style="font-size:13px;font-weight:600;color:${C.text};margin-bottom:12px;">Seguimiento</div>
                <div style="font-size:12px;line-height:2;">
                  <a href="${input.trackingUrl}" style="color:${C.primary};text-decoration:none;font-weight:500;">Ver pedido</a><br/>
                  <a href="${base}/seguimiento" style="color:${C.primary};text-decoration:none;font-weight:500;">Historial</a><br/>
                  <a href="${base}/login" style="color:${C.primary};text-decoration:none;font-weight:500;">Portal</a>
                </div>
              </td>
              <td class="footer-col" width="33%" valign="top" style="padding:0 8px;font-family:Inter,sans-serif;">
                <div style="font-size:13px;font-weight:600;color:${C.text};margin-bottom:12px;">Información</div>
                <div style="font-size:12px;line-height:1.7;color:${C.muted};">
                  Correo automático — no responder.<br/>
                  <a href="${base}/terminos" style="color:${C.muted};text-decoration:underline;">Términos</a> ·
                  <a href="${base}/privacidad" style="color:${C.muted};text-decoration:underline;">Privacidad</a>
                </div>
              </td>
            </tr>
          </table>
        </td></tr>

        <tr><td align="center" style="padding:32px 8px 0;font-family:Inter,sans-serif;">
          <table role="presentation" cellspacing="0" cellpadding="0"><tr>
            <td>${logoMark(28)}</td>
            <td style="padding-left:10px;font-size:11px;color:${C.muted};">© ${year} ${brand}</td>
          </tr></table>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
