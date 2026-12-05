import {
  infoSection,
  messageBlock,
  primaryButton,
  transactionalShell,
} from "@/lib/email/templates/transactional-shell";
import {
  escapeHtml,
  formatDateCompactAR,
  formatVentana,
} from "@/lib/email/templates/utils";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";

export type EnvioEmailContext = {
  nombre: string;
  codigo: string;
  direccion: string;
  trackingUrl: string;
  /** Tienda que vendió el pedido (Cliente.nombre). null para envíos particulares. */
  tiendaNombre?: string | null;
  /** Contacto público de la tienda (para "la tienda te va a contactar"). */
  tiendaTelefono?: string | null;
  tiendaEmail?: string | null;
  choferNombre?: string | null;
  ventanaDesde?: Date | null;
  ventanaHasta?: Date | null;
  notasEntrega?: string | null;
  createdAt?: Date;
  enviadoAt?: Date;
  entregadoAt?: Date | null;
  fallidoAt?: Date | null;
};

type Variant = "confirmado" | "en_camino" | "proximo" | "entregado" | "fallido";

function numeroEnvio(codigo: string) {
  return formatNumeroEnvio(codigo);
}

function greeting(nombre: string, detail: string) {
  const text = nombre.trim()
    ? `Hola <strong style="color:#111827;font-weight:600;">${escapeHtml(nombre)}</strong>, ${detail}`
    : detail.charAt(0).toUpperCase() + detail.slice(1);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function tienda(ctx: EnvioEmailContext) {
  return ctx.tiendaNombre?.trim() || "";
}

/** "tu pedido de <strong>Tienda</strong>" o "tu envío" si no hay tienda. */
function pedidoHtml(ctx: EnvioEmailContext) {
  const t = tienda(ctx);
  return t
    ? `tu pedido de <strong style="color:#111827;font-weight:600;">${escapeHtml(t)}</strong>`
    : "tu envío";
}

function pedidoText(ctx: EnvioEmailContext) {
  const t = tienda(ctx);
  return t ? `tu pedido de ${t}` : "tu envío";
}

function tiendaContactoText(ctx: EnvioEmailContext) {
  return [ctx.tiendaTelefono?.trim(), ctx.tiendaEmail?.trim()]
    .filter(Boolean)
    .join(" · ");
}

function eventDate(variant: Variant, ctx: EnvioEmailContext) {
  if (variant === "entregado" && ctx.entregadoAt) return ctx.entregadoAt;
  if (variant === "fallido" && ctx.fallidoAt) return ctx.fallidoAt;
  if ((variant === "en_camino" || variant === "proximo") && ctx.enviadoAt) {
    return ctx.enviadoAt;
  }
  if (ctx.createdAt) return ctx.createdAt;
  return new Date();
}

function ventanaHtml(ctx: EnvioEmailContext) {
  const v = formatVentana(ctx.ventanaDesde ?? null, ctx.ventanaHasta ?? null);
  return v ? escapeHtml(v) : "";
}

function choferHtml(ctx: EnvioEmailContext) {
  return ctx.choferNombre?.trim() ? escapeHtml(ctx.choferNombre) : "";
}

function direccionHtml(ctx: EnvioEmailContext) {
  return ctx.direccion?.trim() ? escapeHtml(ctx.direccion) : "";
}

function tiendaHtml(ctx: EnvioEmailContext) {
  const t = tienda(ctx);
  return t ? escapeHtml(t) : "";
}

type Extras = { motivo?: string; enviosAntes?: number };

/** Frase de cola para el aviso de cercanía. */
export function proximoDetalle(enviosAntes: number | undefined) {
  if (enviosAntes == null) return "el repartidor está cerca de tu dirección.";
  if (enviosAntes <= 0) return "sos la próxima entrega del repartidor.";
  if (enviosAntes === 1) return "el repartidor tiene 1 entrega antes de la tuya.";
  return `el repartidor tiene ${enviosAntes} entregas antes de la tuya.`;
}

function compactBody(variant: Variant, ctx: EnvioEmailContext, extras?: Extras) {
  const numero = `#${escapeHtml(numeroEnvio(ctx.codigo))}`;
  const ventana = ventanaHtml(ctx);
  const chofer = choferHtml(ctx);
  const direccion = direccionHtml(ctx);
  const tiendaRow = { label: "Tienda", valueHtml: tiendaHtml(ctx), hideIfEmpty: true };

  if (variant === "confirmado") {
    return `
      ${messageBlock({
        variant: "confirmado",
        label: "ENVÍO CONFIRMADO",
        title: "Recibimos tu envío",
        messageHtml: greeting(
          ctx.nombre,
          `registramos ${pedidoHtml(ctx)} y ya podés consultar su estado.`,
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
        tiendaRow,
        { label: "Entrega estimada", valueHtml: ventana, hideIfEmpty: true },
        { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
      ])}
      ${primaryButton(ctx.trackingUrl, "Seguir envío")}
    `;
  }

  if (variant === "en_camino") {
    return `
      ${messageBlock({
        variant: "en_camino",
        label: "EN CAMINO",
        title: "Tu envío está en camino",
        messageHtml: greeting(
          ctx.nombre,
          `${pedidoHtml(ctx)} ya salió hacia tu dirección.`,
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
        tiendaRow,
        { label: "Entrega estimada", valueHtml: ventana, hideIfEmpty: true },
        { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
        { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
      ])}
      ${primaryButton(ctx.trackingUrl, "Seguir envío")}
    `;
  }

  if (variant === "proximo") {
    return `
      ${messageBlock({
        variant: "proximo",
        label: "ESTÁ CERCA",
        title: "Tu pedido está cerca",
        messageHtml: greeting(ctx.nombre, escapeHtml(proximoDetalle(extras?.enviosAntes))),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
        tiendaRow,
        { label: "Entrega estimada", valueHtml: ventana, hideIfEmpty: true },
        { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
        { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
      ])}
      ${primaryButton(ctx.trackingUrl, "Seguir envío")}
    `;
  }

  if (variant === "entregado") {
    const fecha = escapeHtml(formatDateCompactAR(eventDate(variant, ctx)));
    return `
      ${messageBlock({
        variant: "entregado",
        label: "ENTREGA CONFIRMADA",
        title: "¡Tu envío fue entregado!",
        messageHtml: greeting(
          ctx.nombre,
          tienda(ctx)
            ? `${pedidoHtml(ctx)} se entregó correctamente.`
            : "la entrega se completó correctamente.",
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
        tiendaRow,
        { label: "Fecha de entrega", valueHtml: fecha },
        { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
        { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
      ])}
      ${primaryButton(ctx.trackingUrl, "Ver detalles del envío")}
    `;
  }

  const motivo = extras?.motivo?.trim();
  const fechaIntento = escapeHtml(formatDateCompactAR(eventDate(variant, ctx)));
  const t = tienda(ctx);
  const contacto = tiendaContactoText(ctx);

  return `
    ${messageBlock({
      variant: "fallido",
      label: "ENTREGA NO REALIZADA",
      title: "No pudimos completar la entrega",
      messageHtml: greeting(
        ctx.nombre,
        t
          ? `<strong style="color:#111827;font-weight:600;">${escapeHtml(t)}</strong> te va a contactar para coordinar una nueva entrega. También podés revisar el estado del envío para conocer los próximos pasos.`
          : "revisá el estado del envío para conocer los próximos pasos.",
      ),
    })}
    ${infoSection([
      { label: "Número de envío", valueHtml: numero },
      { label: "Fecha del intento", valueHtml: fechaIntento },
      { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
      { label: "Motivo", valueHtml: motivo ? escapeHtml(motivo) : "", hideIfEmpty: true },
      tiendaRow,
      {
        label: "Contacto de la tienda",
        valueHtml: t && contacto ? escapeHtml(contacto) : "",
        hideIfEmpty: true,
      },
      { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
    ])}
    ${primaryButton(ctx.trackingUrl, "Ver detalles del envío")}
  `;
}

const SUBJECTS: Record<Variant, string> = {
  confirmado: "Recibimos tu envío",
  en_camino: "Tu envío está en camino",
  proximo: "Tu pedido está cerca",
  entregado: "Tu envío fue entregado",
  fallido: "No pudimos completar la entrega",
};

const PREHEADERS: Record<Variant, string> = {
  confirmado: "Tu envío fue registrado. Consultá su estado en línea.",
  en_camino: "Tu envío va en camino hacia tu dirección.",
  proximo: "El repartidor está cerca de tu dirección.",
  entregado: "Tu envío fue entregado correctamente.",
  fallido: "No pudimos completar la entrega de tu envío.",
};

function buildEmail(variant: Variant, ctx: EnvioEmailContext, extras?: Extras) {
  const html = transactionalShell({
    preheader: PREHEADERS[variant],
    title: SUBJECTS[variant],
    bodyHtml: compactBody(variant, ctx, extras),
  });
  return { html, subject: SUBJECTS[variant] };
}

/** "Asunto — Tienda #NUM" (sin tienda: "Asunto — #NUM"). */
function fullSubject(subject: string, ctx: EnvioEmailContext) {
  const t = tienda(ctx);
  const numero = numeroEnvio(ctx.codigo);
  return t ? `${subject} — ${t} #${numero}` : `${subject} — #${numero}`;
}

function plainText(
  ctx: EnvioEmailContext,
  headline: string,
  opts?: { motivo?: string; contactoTienda?: boolean },
) {
  const numero = numeroEnvio(ctx.codigo);
  const ventana = formatVentana(ctx.ventanaDesde ?? null, ctx.ventanaHasta ?? null);
  const contacto = opts?.contactoTienda ? tiendaContactoText(ctx) : "";
  return [
    ctx.nombre.trim() ? `Hola ${ctx.nombre},` : "Hola,",
    "",
    headline,
    opts?.motivo ? `Motivo: ${opts.motivo}` : "",
    `Número de envío: #${numero}`,
    tienda(ctx) ? `Tienda: ${tienda(ctx)}` : "",
    contacto ? `Contacto de la tienda: ${contacto}` : "",
    ventana ? `Entrega estimada: ${ventana}` : "",
    ctx.direccion ? `Dirección: ${ctx.direccion}` : "",
    ctx.choferNombre?.trim() ? `Repartidor: ${ctx.choferNombre}` : "",
    ctx.trackingUrl ? `Seguimiento: ${ctx.trackingUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function envioRecibidoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("confirmado", ctx);
  return {
    subject: fullSubject(subject, ctx),
    html,
    text: plainText(
      ctx,
      `Registramos ${pedidoText(ctx)} y ya podés consultar su estado.`,
    ),
  };
}

export function envioEnCaminoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("en_camino", ctx);
  return {
    subject: fullSubject(subject, ctx),
    html,
    text: plainText(ctx, `${capitalize(pedidoText(ctx))} está en camino.`),
  };
}

/** Aviso de cercanía: pocas entregas antes de la del destinatario. */
export function envioProximoEmail(ctx: EnvioEmailContext & { enviosAntes?: number }) {
  const { html, subject } = buildEmail("proximo", ctx, {
    enviosAntes: ctx.enviosAntes,
  });
  return {
    subject: fullSubject(subject, ctx),
    html,
    text: plainText(
      ctx,
      `${capitalize(pedidoText(ctx))} está cerca: ${proximoDetalle(ctx.enviosAntes)}`,
    ),
  };
}

export function envioEntregadoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("entregado", ctx);
  return {
    subject: fullSubject(subject, ctx),
    html,
    text: plainText(ctx, `${capitalize(pedidoText(ctx))} fue entregado.`),
  };
}

export function envioFallidoEmail(ctx: EnvioEmailContext & { motivo?: string }) {
  const motivo = ctx.motivo?.trim();
  const { html, subject } = buildEmail("fallido", ctx, { motivo });
  const t = tienda(ctx);
  return {
    subject: fullSubject(subject, ctx),
    html,
    text: plainText(
      ctx,
      t
        ? `No pudimos completar la entrega. ${t} te va a contactar para coordinar una nueva entrega.`
        : "No pudimos completar la entrega. Revisá el estado del envío para conocer los próximos pasos.",
      { motivo, contactoTienda: Boolean(t) },
    ),
  };
}

export function envioEnCaminoEmailDemo(trackingUrl: string) {
  return envioEnCaminoEmail({
    nombre: "Test",
    codigo: "DEMO-001",
    direccion: "Av. Corrientes 1234, CABA",
    trackingUrl,
    tiendaNombre: "Tienda Demo",
    choferNombre: "Juan Pérez",
    ventanaDesde: new Date(`${new Date().toISOString().slice(0, 10)}T14:00:00`),
    ventanaHasta: new Date(`${new Date().toISOString().slice(0, 10)}T18:00:00`),
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    enviadoAt: new Date(),
  });
}
