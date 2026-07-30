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
  choferNombre?: string | null;
  ventanaDesde?: Date | null;
  ventanaHasta?: Date | null;
  notasEntrega?: string | null;
  createdAt?: Date;
  enviadoAt?: Date;
  entregadoAt?: Date | null;
  fallidoAt?: Date | null;
};

type Variant = "confirmado" | "en_camino" | "entregado" | "fallido";

function numeroEnvio(codigo: string) {
  return formatNumeroEnvio(codigo);
}

function greeting(nombre: string, detail: string) {
  const text = nombre.trim()
    ? `Hola <strong style="color:#111827;font-weight:600;">${escapeHtml(nombre)}</strong>, ${detail}`
    : detail.charAt(0).toUpperCase() + detail.slice(1);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function eventDate(variant: Variant, ctx: EnvioEmailContext) {
  if (variant === "entregado" && ctx.entregadoAt) return ctx.entregadoAt;
  if (variant === "fallido" && ctx.fallidoAt) return ctx.fallidoAt;
  if (variant === "en_camino" && ctx.enviadoAt) return ctx.enviadoAt;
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

function compactBody(
  variant: Variant,
  ctx: EnvioEmailContext,
  extras?: { motivo?: string },
) {
  const numero = `#${escapeHtml(numeroEnvio(ctx.codigo))}`;
  const ventana = ventanaHtml(ctx);
  const chofer = choferHtml(ctx);
  const direccion = direccionHtml(ctx);

  if (variant === "confirmado") {
    return `
      ${messageBlock({
        variant: "confirmado",
        label: "ENVÍO CONFIRMADO",
        title: "Recibimos tu envío",
        messageHtml: greeting(
          ctx.nombre,
          "registramos tu envío y ya podés consultar su estado.",
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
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
          "el repartidor ya salió hacia tu dirección.",
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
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
          "la entrega se completó correctamente.",
        ),
      })}
      ${infoSection([
        { label: "Número de envío", valueHtml: numero },
        { label: "Fecha de entrega", valueHtml: fecha },
        { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
        { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
      ])}
      ${primaryButton(ctx.trackingUrl, "Ver detalles del envío")}
    `;
  }

  const motivo = extras?.motivo?.trim();
  const fechaIntento = escapeHtml(formatDateCompactAR(eventDate(variant, ctx)));

  return `
    ${messageBlock({
      variant: "fallido",
      label: "ENTREGA NO REALIZADA",
      title: "No pudimos completar la entrega",
      messageHtml: greeting(
        ctx.nombre,
        "revisá el estado del envío para conocer los próximos pasos.",
      ),
    })}
    ${infoSection([
      { label: "Número de envío", valueHtml: numero },
      { label: "Fecha del intento", valueHtml: fechaIntento },
      { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
      { label: "Motivo", valueHtml: motivo ? escapeHtml(motivo) : "", hideIfEmpty: true },
      { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
    ])}
    ${primaryButton(ctx.trackingUrl, "Ver detalles del envío")}
  `;
}

const SUBJECTS: Record<Variant, string> = {
  confirmado: "Recibimos tu envío",
  en_camino: "Tu envío está en camino",
  entregado: "Tu envío fue entregado",
  fallido: "No pudimos completar la entrega",
};

const PREHEADERS: Record<Variant, string> = {
  confirmado: "Tu envío fue registrado. Consultá su estado en línea.",
  en_camino: "Tu envío va en camino hacia tu dirección.",
  entregado: "Tu envío fue entregado correctamente.",
  fallido: "No pudimos completar la entrega de tu envío.",
};

function buildEmail(variant: Variant, ctx: EnvioEmailContext, extras?: { motivo?: string }) {
  const html = transactionalShell({
    preheader: PREHEADERS[variant],
    title: SUBJECTS[variant],
    bodyHtml: compactBody(variant, ctx, extras),
  });
  return { html, subject: SUBJECTS[variant] };
}

function plainText(ctx: EnvioEmailContext, headline: string, motivo?: string) {
  const numero = numeroEnvio(ctx.codigo);
  const ventana = formatVentana(ctx.ventanaDesde ?? null, ctx.ventanaHasta ?? null);
  return [
    ctx.nombre.trim() ? `Hola ${ctx.nombre},` : "Hola,",
    "",
    headline,
    motivo ? `Motivo: ${motivo}` : "",
    `Número de envío: #${numero}`,
    ventana ? `Entrega estimada: ${ventana}` : "",
    ctx.direccion ? `Dirección: ${ctx.direccion}` : "",
    ctx.choferNombre?.trim() ? `Repartidor: ${ctx.choferNombre}` : "",
    ctx.trackingUrl ? `Seguimiento: ${ctx.trackingUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function envioRecibidoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("confirmado", ctx);
  const numero = numeroEnvio(ctx.codigo);
  return {
    subject: `${subject} — #${numero}`,
    html,
    text: plainText(ctx, "Registramos tu envío y ya podés consultar su estado."),
  };
}

export function envioEnCaminoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("en_camino", ctx);
  const numero = numeroEnvio(ctx.codigo);
  return {
    subject: `${subject} — #${numero}`,
    html,
    text: plainText(ctx, "Tu envío está en camino."),
  };
}

export function envioEntregadoEmail(ctx: EnvioEmailContext) {
  const { html, subject } = buildEmail("entregado", ctx);
  const numero = numeroEnvio(ctx.codigo);
  return {
    subject: `${subject} — #${numero}`,
    html,
    text: plainText(ctx, "Tu envío fue entregado."),
  };
}

export function envioFallidoEmail(ctx: EnvioEmailContext & { motivo?: string }) {
  const motivo = ctx.motivo?.trim();
  const { html, subject } = buildEmail("fallido", ctx, { motivo });
  const numero = numeroEnvio(ctx.codigo);
  return {
    subject: `${subject} — #${numero}`,
    html,
    text: plainText(
      ctx,
      "No pudimos completar la entrega. Revisá el estado del envío para conocer los próximos pasos.",
      motivo,
    ),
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
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    enviadoAt: new Date(),
  });
}
