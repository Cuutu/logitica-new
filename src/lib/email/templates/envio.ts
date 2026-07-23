import { escapeHtml, formatDateTimeAR } from "@/lib/email/templates/utils";
import {
  C,
  detailItem,
  premiumShell,
  primaryButton,
  secondaryButton,
} from "@/lib/email/templates/shell";
import { heroIllustration, iconSvg, miniMapIllustration } from "@/lib/email/templates/icons";

export type EnvioEmailContext = {
  nombre: string;
  codigo: string;
  direccion: string;
  trackingUrl: string;
  choferNombre?: string | null;
  ventanaDesde?: Date | null;
  ventanaHasta?: Date | null;
  notasEntrega?: string | null;
  createdAt?: Date;
  enviadoAt?: Date;
  entregadoAt?: Date | null;
};

type TimelineStep = {
  label: string;
  state: "done" | "active" | "pending";
};

function formatEtaCard(desde: Date | null, hasta: Date | null) {
  if (!desde && !hasta) return null;

  const now = new Date();
  const isToday = desde && desde.toDateString() === now.toDateString();
  const dayFmt = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });
  const timeFmt = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" });

  const dayLabel = isToday ? "Hoy" : desde ? dayFmt.format(desde) : dayFmt.format(hasta!);
  let timeRange = "";
  if (desde && hasta) {
    timeRange = `${timeFmt.format(desde)} y ${timeFmt.format(hasta)} hs`;
  } else if (desde) {
    timeRange = `desde ${timeFmt.format(desde)} hs`;
  } else {
    timeRange = `hasta ${timeFmt.format(hasta!)} hs`;
  }

  return { dayLabel, timeRange };
}

function horizontalTimeline(steps: TimelineStep[]) {
  const cells = steps
    .map((step) => {
      const isDone = step.state === "done";
      const isActive = step.state === "active";
      const bg = isDone ? C.primary : isActive ? C.amber : C.bg;
      const border = isDone || isActive ? "transparent" : C.border;
      const iconColor = isDone || isActive ? C.white : C.muted;
      const icon = isDone ? "check" : isActive ? "truck" : "circle";
      const labelColor = isActive ? C.text : isDone ? C.text : C.muted;
      const weight = isActive ? "700" : "600";

      return `<td class="timeline-cell" align="center" valign="top" width="${Math.floor(100 / steps.length)}%" style="padding:0 4px;font-family:Inter,sans-serif;">
      <div style="width:36px;height:36px;margin:0 auto 10px;background:${bg};border:2px solid ${border};border-radius:50%;line-height:32px;text-align:center;">
        ${iconSvg(icon, isDone || isActive ? 18 : 16, iconColor)}
      </div>
      <div style="font-size:11px;font-weight:${weight};color:${labelColor};line-height:1.35;max-width:88px;margin:0 auto;">${step.label}</div>
    </td>`;
    })
    .join("");

  const doneCount = steps.filter((s) => s.state === "done").length;
  const hasActive = steps.some((s) => s.state === "active");
  const progressPct = Math.round(((doneCount + (hasActive ? 0.5 : 0)) / Math.max(steps.length - 1, 1)) * 100);

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:36px 0 8px;">
  <tr><td style="font-size:11px;font-weight:700;color:${C.muted};letter-spacing:0.1em;padding-bottom:20px;">SEGUIMIENTO</td></tr>
  <tr><td style="padding-bottom:8px;">
    <div style="height:3px;background:${C.border};border-radius:99px;overflow:hidden;margin:0 8px 24px;">
      <div style="width:${Math.min(progressPct, 100)}%;height:3px;background:linear-gradient(90deg,${C.primary},${C.amber});border-radius:99px;"></div>
    </div>
  </td></tr>
  <tr>${cells}</tr>
</table>`;
}

function heroSection(title: string, description: string) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:40px;">
  <tr>
    <td class="stack" valign="top" width="55%" style="padding-right:16px;">
      <h1 class="hero-title" style="margin:0 0 14px;font-family:Inter,sans-serif;font-size:32px;font-weight:700;line-height:1.15;letter-spacing:-0.03em;color:${C.text};">${title}</h1>
      <p style="margin:0;font-family:Inter,sans-serif;font-size:15px;font-weight:400;line-height:1.65;color:${C.muted};">${description}</p>
    </td>
    <td class="stack hide-mobile" align="right" valign="middle" width="45%">${heroIllustration()}</td>
  </tr>
</table>`;
}

function detailsGrid(ctx: EnvioEmailContext, estadoLabel: string, estadoColor: string) {
  const fecha = formatDateTimeAR(ctx.enviadoAt ?? ctx.createdAt ?? new Date());

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="card-hover" style="margin-bottom:28px;background:${C.white};border:1px solid ${C.border};border-radius:${C.radius};box-shadow:${C.shadow};">
  <tr><td style="padding:28px 24px;">
    <div style="font-size:11px;font-weight:700;color:${C.muted};letter-spacing:0.08em;margin-bottom:24px;">DETALLES DEL ENVÍO</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
      <td class="stack" width="50%" valign="top" style="padding-right:12px;">
        ${detailItem("package", "Código de envío", `<span style="font-family:ui-monospace,monospace;">${escapeHtml(ctx.codigo)}</span>`)}
        ${detailItem("calendar", "Fecha", escapeHtml(fecha))}
      </td>
      <td class="stack" width="50%" valign="top" style="padding-left:12px;">
        ${detailItem("check", "Estado", `<span style="color:${estadoColor};">${escapeHtml(estadoLabel)}</span>`, estadoColor)}
        ${ctx.choferNombre ? detailItem("user", "Repartidor", escapeHtml(ctx.choferNombre)) : detailItem("user", "Repartidor", "Asignado")}
      </td>
    </tr></table>
  </td></tr>
</table>`;
}

function etaCard(ctx: EnvioEmailContext) {
  const eta = formatEtaCard(ctx.ventanaDesde ?? null, ctx.ventanaHasta ?? null);

  if (!eta) {
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:28px;background:linear-gradient(135deg,${C.primarySoft} 0%,${C.primaryLight} 100%);border:1px solid #BBF7D0;border-radius:${C.radius};">
    <tr><td style="padding:32px 28px;font-family:Inter,sans-serif;">
      <div style="font-size:11px;font-weight:700;color:${C.primary};letter-spacing:0.1em;margin-bottom:12px;">ENTREGA ESTIMADA</div>
      <div class="eta-time" style="font-size:24px;font-weight:700;color:${C.text};line-height:1.3;">Te avisamos cuando el repartidor esté cerca</div>
    </td></tr>
  </table>`;
  }

  const { dayLabel, timeRange } = eta;

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:28px;background:linear-gradient(135deg,${C.primarySoft} 0%,${C.primaryLight} 100%);border:1px solid #BBF7D0;border-radius:${C.radius};box-shadow:${C.shadow};">
  <tr><td style="padding:36px 32px;font-family:Inter,sans-serif;">
    <table role="presentation" cellspacing="0" cellpadding="0"><tr>
      <td valign="middle" style="padding-right:12px;">${iconSvg("clock", 28, C.primary)}</td>
      <td valign="middle">
        <div style="font-size:11px;font-weight:700;color:${C.primary};letter-spacing:0.12em;margin-bottom:10px;">ENTREGA ESTIMADA</div>
        <div style="font-size:15px;font-weight:500;color:${C.muted};margin-bottom:4px;">${escapeHtml(dayLabel)}</div>
        <div style="font-size:14px;font-weight:500;color:${C.muted};margin-bottom:6px;">Entre</div>
        <div class="eta-time" style="font-size:34px;font-weight:700;color:${C.text};letter-spacing:-0.02em;line-height:1.1;">${escapeHtml(timeRange)}</div>
        <div style="margin-top:14px;font-size:12px;font-weight:400;color:${C.muted};line-height:1.5;">El horario puede variar según el tránsito.</div>
      </td>
    </tr></table>
  </td></tr>
</table>`;
}

function addressCard(ctx: EnvioEmailContext) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ctx.direccion)}`;

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="card-hover" style="margin-bottom:36px;border:1px solid ${C.border};border-radius:${C.radius};box-shadow:${C.shadow};overflow:hidden;">
  <tr>
    <td valign="top" style="padding:28px 24px;background:${C.white};">
      <div style="font-size:11px;font-weight:700;color:${C.muted};letter-spacing:0.08em;margin-bottom:18px;">DIRECCIÓN DE ENTREGA</div>
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td valign="top" width="32">${iconSvg("mapPin", 24, C.primary)}</td>
        <td style="padding-left:12px;font-family:Inter,sans-serif;">
          <div style="font-size:16px;font-weight:600;color:${C.text};line-height:1.5;">${escapeHtml(ctx.direccion)}</div>
          ${ctx.notasEntrega ? `<div style="margin-top:10px;font-size:13px;font-weight:400;color:${C.muted};line-height:1.5;">${escapeHtml(ctx.notasEntrega)}</div>` : ""}
          <div style="margin-top:18px;">${secondaryButton(mapsUrl, "Ver ubicación")}</div>
        </td>
      </tr></table>
    </td>
    <td class="hide-mobile" width="130" valign="middle" align="center" style="background:${C.primarySoft};border-left:1px solid ${C.border};">
      ${miniMapIllustration()}
    </td>
  </tr>
</table>`;
}

function infoCard(trackingUrl: string) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:36px 0 32px;background:${C.bg};border:1px solid ${C.border};border-radius:16px;">
  <tr><td style="padding:24px 28px;font-family:Inter,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
      <td width="44" valign="top">${iconSvg("phone", 24, C.primary)}</td>
      <td valign="top" style="padding-left:8px;">
        <div style="font-size:14px;font-weight:600;color:${C.text};line-height:1.5;margin-bottom:6px;">Seguí tu envío en tiempo real</div>
        <div style="font-size:13px;font-weight:400;color:${C.muted};line-height:1.55;margin-bottom:16px;">Recibí actualizaciones automáticas sobre el estado de tu pedido.</div>
        <a href="${trackingUrl}" style="font-size:13px;font-weight:600;color:${C.primary};text-decoration:none;">Seguir envío →</a>
      </td>
    </tr></table>
  </td></tr>
</table>`;
}

function timelineEnCamino() {
  return horizontalTimeline([
    { label: "Pedido confirmado", state: "done" },
    { label: "Preparando pedido", state: "done" },
    { label: "En camino", state: "active" },
    { label: "Próxima parada", state: "pending" },
    { label: "Entregado", state: "pending" },
  ]);
}

function timelineEntregado() {
  return horizontalTimeline([
    { label: "Pedido confirmado", state: "done" },
    { label: "Preparando pedido", state: "done" },
    { label: "En camino", state: "done" },
    { label: "Próxima parada", state: "done" },
    { label: "Entregado", state: "active" },
  ]);
}

function timelineFallido() {
  return horizontalTimeline([
    { label: "Pedido confirmado", state: "done" },
    { label: "Preparando pedido", state: "done" },
    { label: "En camino", state: "done" },
    { label: "Intento fallido", state: "active" },
    { label: "Reprogramación", state: "pending" },
  ]);
}

function plainText(ctx: EnvioEmailContext, headline: string) {
  return [
    `Hola ${ctx.nombre},`,
    "",
    headline,
    `Código: ${ctx.codigo}`,
    `Dirección: ${ctx.direccion}`,
    ctx.choferNombre ? `Repartidor: ${ctx.choferNombre}` : "",
    `Seguimiento: ${ctx.trackingUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function envioEnCaminoEmail(ctx: EnvioEmailContext) {
  const nombre = escapeHtml(ctx.nombre);
  const body = `
    ${heroSection("Tu envío va en camino", `Hola <strong style="color:${C.text};">${nombre}</strong>, tu pedido salió a repartir. Seguí cada paso desde el botón de abajo.`)}
    ${etaCard(ctx)}
    ${detailsGrid(ctx, "En camino", C.amber)}
    ${addressCard(ctx)}
    ${timelineEnCamino()}
    ${primaryButton(ctx.trackingUrl, "Seguir mi envío", "truck")}
    ${infoCard(ctx.trackingUrl)}
  `;

  const html = premiumShell({
    preheader: `Tu envío ${ctx.codigo} va en camino`,
    title: "Envío en camino",
    statusLabel: "En camino",
    statusColor: C.amber,
    statusBg: C.amberSoft,
    bodyHtml: body,
    trackingUrl: ctx.trackingUrl,
  });

  return { subject: `Tu envío va en camino — ${ctx.codigo}`, html, text: plainText(ctx, "Tu envío va en camino.") };
}

export function envioEntregadoEmail(ctx: EnvioEmailContext) {
  const nombre = escapeHtml(ctx.nombre);
  const body = `
    ${heroSection("¡Entrega confirmada!", `Hola <strong style="color:${C.text};">${nombre}</strong>, tu pedido fue entregado correctamente.`)}
    ${detailsGrid(ctx, "Entregado", C.primary)}
    ${addressCard(ctx)}
    ${timelineEntregado()}
    ${primaryButton(ctx.trackingUrl, "Ver comprobante", "check")}
    ${infoCard(ctx.trackingUrl)}
  `;

  const html = premiumShell({
    preheader: `Entrega confirmada — ${ctx.codigo}`,
    title: "Envío entregado",
    statusLabel: "Entregado",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    bodyHtml: body,
    trackingUrl: ctx.trackingUrl,
  });

  return { subject: `Entregado — ${ctx.codigo}`, html, text: plainText(ctx, "Tu envío fue entregado.") };
}

export function envioFallidoEmail(ctx: EnvioEmailContext & { motivo: string }) {
  const nombre = escapeHtml(ctx.nombre);
  const body = `
    ${heroSection("No pudimos entregar", `Hola <strong style="color:${C.text};">${nombre}</strong>, intentamos entregar tu pedido pero no fue posible.`)}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:28px;background:${C.redSoft};border:1px solid #FECACA;border-radius:16px;">
      <tr><td style="padding:20px 24px;font-family:Inter,sans-serif;">
        <div style="font-size:11px;font-weight:700;color:${C.red};letter-spacing:0.08em;margin-bottom:8px;">MOTIVO</div>
        <div style="font-size:14px;font-weight:500;color:#7F1D1D;line-height:1.55;">${escapeHtml(ctx.motivo)}</div>
      </td></tr>
    </table>
    ${detailsGrid(ctx, "No entregado", C.red)}
    ${addressCard(ctx)}
    ${timelineFallido()}
    ${primaryButton(ctx.trackingUrl, "Ver estado del envío", "mapPin")}
    ${infoCard(ctx.trackingUrl)}
  `;

  const html = premiumShell({
    preheader: `Entrega no realizada — ${ctx.codigo}`,
    title: "Entrega no realizada",
    statusLabel: "No entregado",
    statusColor: C.red,
    statusBg: C.redSoft,
    bodyHtml: body,
    trackingUrl: ctx.trackingUrl,
  });

  return {
    subject: `Entrega no realizada — ${ctx.codigo}`,
    html,
    text: plainText(ctx, `No pudimos entregar. Motivo: ${ctx.motivo}`),
  };
}

export function envioRecibidoEmail(ctx: EnvioEmailContext) {
  const nombre = escapeHtml(ctx.nombre);
  const body = `
    ${heroSection("Recibimos tu pedido", `Hola <strong style="color:${C.text};">${nombre}</strong>, registramos tu envío. Te avisamos cuando salga a repartir.`)}
    ${detailsGrid(ctx, "Pendiente", C.primary)}
    ${addressCard(ctx)}
    ${primaryButton(ctx.trackingUrl, "Ver seguimiento", "package")}
    ${infoCard(ctx.trackingUrl)}
  `;

  const html = premiumShell({
    preheader: `Pedido registrado — ${ctx.codigo}`,
    title: "Pedido recibido",
    statusLabel: "Recibido",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    bodyHtml: body,
    trackingUrl: ctx.trackingUrl,
  });

  return {
    subject: `Recibimos tu pedido — ${ctx.codigo}`,
    html,
    text: plainText(ctx, "Registramos tu envío. Te avisamos cuando salga a repartir."),
  };
}

/** Reenvío desde landing: “no tengo el código”. */
export function envioSeguimientoLinkEmail(ctx: EnvioEmailContext) {
  const nombre = escapeHtml(ctx.nombre);
  const body = `
    ${heroSection(
      "Tu link de seguimiento",
      `Hola <strong style="color:${C.text};">${nombre}</strong>, pediste el link de tu envío. Acá lo tenés.`,
    )}
    ${detailsGrid(ctx, "Seguimiento", C.primary)}
    ${addressCard(ctx)}
    ${primaryButton(ctx.trackingUrl, "Ver estado de mi pedido", "mapPin")}
    ${infoCard(ctx.trackingUrl)}
  `;

  const html = premiumShell({
    preheader: `Seguimiento — ${ctx.codigo}`,
    title: "Seguimiento",
    statusLabel: "Link",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    bodyHtml: body,
    trackingUrl: ctx.trackingUrl,
  });

  return {
    subject: `Seguí tu envío — ${ctx.codigo}`,
    html,
    text: plainText(ctx, "Pediste el link de seguimiento. Abrí el enlace para ver el estado."),
  };
}

export function envioEnCaminoEmailDemo(trackingUrl: string) {
  return envioEnCaminoEmail({
    nombre: "Test",
    codigo: "DEMO-001",
    direccion: "Av. Corrientes 1234, CABA",
    trackingUrl,
    choferNombre: "Juan Pérez",
    ventanaDesde: new Date(`${new Date().toISOString().slice(0, 10)}T14:00:00`),
    ventanaHasta: new Date(`${new Date().toISOString().slice(0, 10)}T18:00:00`),
    notasEntrega: "Piso 5, Dpto. B · Timbre 12",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    enviadoAt: new Date(),
  });
}
